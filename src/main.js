import { CONFIG } from './config.js';
import { audio } from './audio.js';
import { createEffects, clearEffects, spawnImpactPulse, spawnBurst, spawnExplosion, updateEffects } from './effects.js';
import { computeBallRadius, createBall, updateEntityVisuals } from './entities.js';
import { updateEvents, resetEvents } from './events.js';
import {
  computeBox,
  createPhysics,
  resizePhysics,
  stepPhysics,
  addEntityBody,
  removeEntityBody,
} from './physics.js';
import { renderScene } from './renderer.js';
import { setupInput } from './input.js';

const canvas = document.getElementById('sim-canvas');
const ctx = canvas.getContext('2d');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const btnMute = document.getElementById('btn-mute');
const btnFullscreen = document.getElementById('btn-fullscreen');

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

const state = {
  box: computeBox(viewWidth, viewHeight),
  physics: null,
  entities: [],
  nameplates: [],
  winner: null,
  effects: createEffects(),
  paused: false,
  rafId: null,
  lastFrameTime: 0,
  accumulatorMs: 0,
  simTimeSec: 0,
};

function layoutNameplates(rescatter = false) {
  const box = state.box;
  const w = 122;
  const h = 44;
  const margin = 26;
  const placed = [];

  for (let i = 0; i < state.nameplates.length; i++) {
    const np = state.nameplates[i];

    if (rescatter || np.relX == null || np.relY == null) {
      let rx = 0.5;
      let ry = 0.5;
      let x = 0;
      let y = 0;
      const minX = box.left + margin;
      const maxX = Math.max(minX + 1, box.right - w - margin);
      const minY = box.top + margin;
      const maxY = Math.max(minY + 1, box.bottom - h - margin);

      for (let attempt = 0; attempt < 60; attempt++) {
        x = minX + Math.random() * (maxX - minX);
        y = minY + Math.random() * (maxY - minY);
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;

        // Keep clear of the center so nobody gets blown up on frame 1
        const distCenter = Math.hypot(cx - box.cx, cy - box.cy);
        if (distCenter < 115) continue;

        // Keep clear of other nameplates
        const overlaps = placed.some(
          (p) => Math.abs(cx - p.cx) < w + 24 && Math.abs(cy - p.cy) < h + 24
        );
        if (!overlaps) break;
      }

      rx = box.width > 0 ? (x + w * 0.5 - box.left) / box.width : 0.5;
      ry = box.height > 0 ? (y + h * 0.5 - box.top) / box.height : 0.5;
      np.relX = rx;
      np.relY = ry;
    }

    const px = box.left + np.relX * box.width - w * 0.5;
    const py = box.top + np.relY * box.height - h * 0.5;
    const rect = {
      x: Math.max(box.left + 8, Math.min(box.right - w - 8, px)),
      y: Math.max(box.top + 8, Math.min(box.bottom - h - 8, py)),
      w,
      h,
    };
    np.rect = rect;
    placed.push({ cx: rect.x + w * 0.5, cy: rect.y + h * 0.5 });
  }
}

function initNameplates() {
  state.nameplates = CONFIG.nameplates.map((cfg) => ({
    ...cfg,
    lives: 3,
    maxLives: 3,
    hitCooldown: 0,
    wobble: 0,
    out: false,
    relX: null,
    relY: null,
    rect: { x: 0, y: 0, w: 122, h: 48 },
  }));
  state.winner = null;
  layoutNameplates(true);
}

function updateNameplates(dt) {
  for (let i = 0; i < state.nameplates.length; i++) {
    const np = state.nameplates[i];
    if (np.hitCooldown > 0) np.hitCooldown = Math.max(0, np.hitCooldown - dt);
    if (np.wobble > 0) np.wobble = Math.max(0, np.wobble - dt * 2.6);
  }
}

function checkNameplateHits() {
  if (state.winner) return;

  for (let e = 0; e < state.entities.length; e++) {
    const entity = state.entities[e];
    if (entity.type !== 'ball' || entity.isGrabbed) continue;
    const pos = entity.body.position;
    const r = entity.radius;

    for (let i = 0; i < state.nameplates.length; i++) {
      const np = state.nameplates[i];
      if (np.out || np.hitCooldown > 0) continue;
      const rect = np.rect;

      const closestX = Math.max(rect.x, Math.min(pos.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(pos.y, rect.y + rect.h));
      const dist = Math.hypot(pos.x - closestX, pos.y - closestY);

      if (dist <= r) {
        if (entity.role === 'heal') {
          if (np.lives < (np.maxLives || 3)) {
            np.lives = Math.min(np.maxLives || 3, np.lives + 1);
            np.hitCooldown = 0.7;
            np.wobble = 0.6;
            spawnBurst(state.effects, closestX, closestY, '#34d399', 14);
            audio.playBounce(700, 0, 'top');
          }
          break;
        }

        const damage = entity.role === 'ko' ? 99 : 1;
        np.lives = Math.max(0, (np.lives ?? 3) - damage);
        np.hitCooldown = 0.55;
        np.wobble = 1;

        const cx = rect.x + rect.w * 0.5;
        const cy = rect.y + rect.h * 0.5;

        if (np.lives <= 0) {
          np.out = true;
          spawnExplosion(state.effects, cx, cy, entity.role === 'ko' ? '#ff9f1c' : np.color);
          audio.playOut();

          const remaining = state.nameplates.filter((p) => !p.out);
          if (remaining.length === 1) {
            state.winner = remaining[0];
            const wr = state.winner.rect;
            spawnBurst(state.effects, wr.x + wr.w * 0.5, wr.y + wr.h * 0.5, '#ffd166', 32);
            audio.playWinner();
          }
        } else {
          // Crumble effect: chip off colorful rubble pieces + shake!
          state.effects.shake = Math.min(20, state.effects.shake + (np.lives === 1 ? 8 : 5));
          spawnBurst(state.effects, closestX, closestY, np.color, np.lives === 1 ? 20 : 12);
          audio.playCrack(np.lives);
        }
        break;
      }
    }
  }
}

function handleCollision({ entity, side, x, y, speed }) {
  // Speed up the ball every time it hits a wall!
  if (entity.type === 'ball' && !entity.isGrabbed && CONFIG.physics.wallSpeedupPerHit > 0) {
    entity.targetSpeed = Math.min(
      CONFIG.physics.maxSpeed,
      (entity.targetSpeed || speed) + CONFIG.physics.wallSpeedupPerHit
    );
  }

  const effectiveSpeed = entity.targetSpeed || speed;
  const normIntensity = Math.max(0.35, Math.min(1.4, effectiveSpeed / 480));
  entity.pulseScale = Math.min(1, 0.55 + normIntensity * 0.35);

  spawnImpactPulse(state.effects, x, y, side, normIntensity);

  // Subtle stereo pan matching horizontal impact position inside the box
  const pan = state.box.width > 0 ? ((x - state.box.cx) / (state.box.width * 0.5)) * 0.75 : 0;
  audio.playBounce(effectiveSpeed, pan, side);
}

function sizeCanvas() {
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(viewWidth * dpr);
  canvas.height = Math.round(viewHeight * dpr);
  canvas.style.width = `${viewWidth}px`;
  canvas.style.height = `${viewHeight}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const newBox = computeBox(viewWidth, viewHeight);
  state.box = newBox;
  if (state.physics) {
    resizePhysics(state.physics, newBox, state.entities);
  }
  layoutNameplates();
}

function resetExperiment() {
  // Remove existing entity bodies
  for (let i = 0; i < state.entities.length; i++) {
    removeEntityBody(state.physics, state.entities[i]);
  }
  state.entities.length = 0;
  clearEffects(state.effects);
  resetEvents(state);
  initNameplates();

  // Spawn three special balls: Pink (crumble), Fire/Gold ⚡ (1-hit KO), Green + (heal)
  const radius = computeBallRadius(state.box);
  const offset = radius * 2.2;

  const pinkBall = createBall(state.box.cx, state.box.cy, radius, {
    role: 'normal',
    angleDeg: 34,
    speed: CONFIG.ball.initialSpeed,
  });

  const koBall = createBall(state.box.cx - offset, state.box.cy, Math.round(radius * 1.12), {
    role: 'ko',
    angleDeg: 148,
    speed: Math.round(CONFIG.ball.initialSpeed * 0.92),
    core: '#ff8800',
    highlight: '#fff3a8',
    mid: '#e63900',
    shadow: '#7a1200',
    rim: 'rgba(255, 220, 140, 0.7)',
    glow: 'rgba(255, 140, 0, 0.55)',
    trailRgb: '255, 150, 30',
  });

  const healBall = createBall(state.box.cx + offset, state.box.cy, Math.round(radius * 0.88), {
    role: 'heal',
    angleDeg: -52,
    speed: Math.round(CONFIG.ball.initialSpeed * 1.05),
    core: '#10b981',
    highlight: '#b8ffe2',
    mid: '#059669',
    shadow: '#064e3b',
    rim: 'rgba(167, 243, 208, 0.7)',
    glow: 'rgba(52, 211, 153, 0.52)',
    trailRgb: '52, 211, 153',
  });

  for (const b of [pinkBall, koBall, healBall]) {
    state.entities.push(b);
    addEntityBody(state.physics, b);
  }

  state.simTimeSec = 0;
  state.accumulatorMs = 0;
}

function setPaused(paused) {
  state.paused = paused;
  btnPause.setAttribute('aria-pressed', String(paused));
  btnPause.title = paused ? 'Resume (Space)' : 'Pause (Space)';
}

function togglePause() {
  setPaused(!state.paused);
}

function toggleMute() {
  audio.unlock();
  const muted = audio.toggleMute();
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMute.title = muted ? 'Unmute (M)' : 'Mute (M)';
}

function updateFullscreenButton() {
  const isFs = Boolean(document.fullscreenElement);
  btnFullscreen.setAttribute('aria-pressed', String(isFs));
  btnFullscreen.title = isFs ? 'Exit Fullscreen (F)' : 'Fullscreen (F)';
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function init() {
  sizeCanvas();
  state.physics = createPhysics(state.box, handleCollision);
  resetExperiment();

  setupInput(canvas, state);

  // Controls
  btnPause.addEventListener('click', () => {
    audio.unlock();
    togglePause();
  });
  btnReset.addEventListener('click', () => {
    audio.unlock();
    resetExperiment();
  });
  btnMute.addEventListener('click', toggleMute);
  btnFullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFullscreenButton);

  // Keyboard shortcuts
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const key = event.key.toLowerCase();
    if (event.code === 'Space') {
      event.preventDefault();
      audio.unlock();
      togglePause();
    } else if (key === 'r') {
      audio.unlock();
      resetExperiment();
    } else if (key === 'm') {
      toggleMute();
    } else if (key === 'f') {
      toggleFullscreen();
    }
  });

  // Responsive resizing
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    sizeCanvas();
    resizeTimer = setTimeout(sizeCanvas, 60);
  });

  // Main animation loop (fixed-timestep physics, smooth 60 FPS rendering)
  state.lastFrameTime = performance.now();
  function frame(now) {
    const rawDtMs = Math.min(50, Math.max(0, now - state.lastFrameTime));
    state.lastFrameTime = now;

    if (!state.paused) {
      state.accumulatorMs += rawDtMs;
      const fixedDtMs = CONFIG.physics.fixedDt;
      const fixedDtSec = fixedDtMs / 1000;
      let steps = 0;

      while (state.accumulatorMs >= fixedDtMs && steps < CONFIG.physics.maxSubSteps) {
        stepPhysics(state.physics, state.entities);
        updateNameplates(fixedDtSec);
        checkNameplateHits();
        state.simTimeSec += fixedDtSec;
        updateEvents(state, fixedDtSec, state.simTimeSec);
        for (let i = 0; i < state.entities.length; i++) {
          updateEntityVisuals(state.entities[i], fixedDtSec, state.simTimeSec);
        }
        updateEffects(state.effects, fixedDtSec);
        state.accumulatorMs -= fixedDtMs;
        steps++;
      }
    }

    renderScene(ctx, viewWidth, viewHeight, state, state.simTimeSec);
    state.rafId = requestAnimationFrame(frame);
  }

  state.rafId = requestAnimationFrame(frame);
}

init();

// Expose state cleanly for HMR / live inspection during collaboration
window.__CHAMBERS_LAB__ = state;
