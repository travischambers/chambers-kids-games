import { CONFIG } from './config.js';
import { audio } from './audio.js';
import { createEffects, clearEffects, spawnImpactPulse, updateEffects } from './effects.js';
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
  effects: createEffects(),
  paused: false,
  rafId: null,
  lastFrameTime: 0,
  accumulatorMs: 0,
  simTimeSec: 0,
};

function handleCollision({ entity, side, x, y, speed }) {
  const normIntensity = Math.max(0.35, Math.min(1.4, speed / 480));
  entity.pulseScale = Math.min(1, 0.55 + normIntensity * 0.35);

  spawnImpactPulse(state.effects, x, y, side, normIntensity);

  // Subtle stereo pan matching horizontal impact position inside the box
  const pan = state.box.width > 0 ? ((x - state.box.cx) / (state.box.width * 0.5)) * 0.75 : 0;
  audio.playBounce(speed, pan, side);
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
}

function resetExperiment() {
  // Remove existing entity bodies
  for (let i = 0; i < state.entities.length; i++) {
    removeEntityBody(state.physics, state.entities[i]);
  }
  state.entities.length = 0;
  clearEffects(state.effects);
  resetEvents(state);

  // Reset to one vibrant red ball starting diagonally from center
  const radius = computeBallRadius(state.box);
  const ball = createBall(state.box.cx, state.box.cy, radius);
  state.entities.push(ball);
  addEntityBody(state.physics, ball);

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
