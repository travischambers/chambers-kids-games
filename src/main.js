import Matter from 'matter-js';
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
import { createRaceState, resetRace, resizeRace, setupRaceInput, updateRace, renderRace } from './race.js';
import {
  createBasketballState,
  resetBasketball,
  resizeBasketball,
  setupBasketballInput,
  updateBasketball,
  renderBasketball,
} from './basketball.js';
import {
  createFootballState,
  resetFootball,
  resizeFootball,
  setupFootballInput,
  updateFootball,
  renderFootball,
} from './football.js';
import {
  createCastleState,
  resetCastle,
  resizeCastle,
  setupCastleInput,
  updateCastle,
  renderCastle,
} from './castle.js';
import {
  createBuilderState,
  resetBuilder,
  resizeBuilder,
  setupBuilderInput,
  updateBuilder,
  renderBuilder,
  PALETTE,
} from './builder.js';
import {
  createLionsState,
  resetLions,
  resizeLions,
  setupLionsInput,
  updateLions,
  renderLions,
} from './lions.js';
import {
  createLegoState,
  resetLego,
  resizeLego,
  setupLegoInput,
  updateLego,
  renderLego,
  LEGO_PALETTE,
} from './legocastle.js';
import {
  createCoasterState,
  resetCoaster,
  resizeCoaster,
  setupCoasterInput,
  updateCoaster,
  renderCoaster,
} from './coaster.js';
import {
  createMotoState,
  resetMoto,
  resizeMoto,
  setupMotoInput,
  updateMoto,
  renderMoto,
} from './moto.js';
import {
  createNailState,
  resetNailSalon,
  setupNailInput,
  updateNailSalon,
  renderNailSalon,
} from './nailsalon.js';
import { GAMES } from './games.js';

const canvas = document.getElementById('sim-canvas');
const ctx = canvas.getContext('2d');
const homeScreen = document.getElementById('home-screen');
const gameGrid = document.getElementById('game-grid');
const btnHome = document.getElementById('btn-home');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const btnMute = document.getElementById('btn-mute');
const btnFullscreen = document.getElementById('btn-fullscreen');

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

const urlGame = new URLSearchParams(window.location.search).get('game');
const initialMode = urlGame === 'home' ? 'home' : urlGame || 'home';

const state = {
  mode: initialMode, // 'home' | 'newgame' | 'moto' | 'coaster' | 'lego' | 'lions' | 'builder' | 'castle' | 'football' | 'basketball' | 'race' | 'knockout'
  box: computeBox(viewWidth, viewHeight),
  physics: null,
  entities: [],
  nameplates: [],
  winner: null,
  race: null,
  basketball: null,
  football: null,
  castle: null,
  builder: null,
  lions: null,
  lego: null,
  coaster: null,
  moto: null,
  nailsalon: null,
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
  state.nameplates = CONFIG.nameplates.map((cfg, idx) => ({
    ...cfg,
    lives: 3,
    maxLives: 3,
    hitCooldown: 0,
    wobble: 0,
    out: false,
    relX: null,
    relY: null,
    orbitAngle: (idx * Math.PI * 2) / 5,
    orbitSpeed: 1.55 + (idx % 2) * 0.35,
    shields: Array.from({ length: 5 }, () => ({
      active: true,
      respawnTimer: 0,
      radius: 8,
      x: 0,
      y: 0,
    })),
    rect: { x: 0, y: 0, w: 122, h: 48 },
  }));
  state.winner = null;
  layoutNameplates(true);
}

function updateNameplates(dt) {
  // Drive the currently controlled name box with Arrow keys or WASD
  const controlled = state.nameplates.find((p) => !p.out && p.id === state.controlledId)
    || state.nameplates.find((p) => !p.out);
  if (controlled && state.keys && state.keys.size > 0 && !state.winner) {
    const speed = 340 * dt;
    let dx = 0;
    let dy = 0;
    if (state.keys.has('arrowleft') || state.keys.has('a')) dx -= 1;
    if (state.keys.has('arrowright') || state.keys.has('d')) dx += 1;
    if (state.keys.has('arrowup') || state.keys.has('w')) dy -= 1;
    if (state.keys.has('arrowdown') || state.keys.has('s')) dy += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      const box = state.box;
      const r = controlled.rect;
      r.x = Math.max(box.left + 8, Math.min(box.right - r.w - 8, r.x + (dx / len) * speed));
      r.y = Math.max(box.top + 8, Math.min(box.bottom - r.h - 8, r.y + (dy / len) * speed));
      controlled.relX = box.width > 0 ? (r.x + r.w * 0.5 - box.left) / box.width : 0.5;
      controlled.relY = box.height > 0 ? (r.y + r.h * 0.5 - box.top) / box.height : 0.5;
    }
  }

  for (let i = 0; i < state.nameplates.length; i++) {
    const np = state.nameplates[i];
    if (np.hitCooldown > 0) np.hitCooldown = Math.max(0, np.hitCooldown - dt);
    if (np.wobble > 0) np.wobble = Math.max(0, np.wobble - dt * 2.6);

    if (np.out || !np.shields) continue;
    np.orbitAngle += np.orbitSpeed * dt;
    const cx = np.rect.x + np.rect.w * 0.5;
    const cy = np.rect.y + np.rect.h * 0.5;
    const rx = np.rect.w * 0.5 + 24;
    const ry = np.rect.h * 0.5 + 22;

    for (let s = 0; s < np.shields.length; s++) {
      const sh = np.shields[s];
      if (!sh.active) {
        sh.respawnTimer -= dt;
        if (sh.respawnTimer <= 0) {
          sh.active = true;
          sh.respawnTimer = 0;
        }
      }
      const a = np.orbitAngle + (Math.PI * 2 * s) / np.shields.length;
      sh.x = cx + Math.cos(a) * rx;
      sh.y = cy + Math.sin(a) * ry;
    }
  }

  // Let the player-controlled box hunt & bonk rival boxes!
  if (controlled && !state.winner) {
    const a = controlled.rect;
    for (let i = 0; i < state.nameplates.length; i++) {
      const target = state.nameplates[i];
      if (target.out || target.id === controlled.id || target.hitCooldown > 0) continue;
      const b = target.rect;
      const overlap =
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y;
      if (overlap) {
        target.lives = Math.max(0, (target.lives ?? 3) - 1);
        target.hitCooldown = 0.7;
        target.wobble = 1;
        const tcx = b.x + b.w * 0.5;
        const tcy = b.y + b.h * 0.5;

        if (target.lives <= 0) {
          target.out = true;
          spawnExplosion(state.effects, tcx, tcy, target.color);
          audio.playOut();

          const ownerBallIdx = state.entities.findIndex((ent) => ent.ownerId === target.id);
          if (ownerBallIdx !== -1) {
            removeEntityBody(state.physics, state.entities[ownerBallIdx]);
            state.entities.splice(ownerBallIdx, 1);
          }

          const remaining = state.nameplates.filter((p) => !p.out);
          if (remaining.length === 1) {
            state.winner = remaining[0];
            const wr = state.winner.rect;
            spawnBurst(state.effects, wr.x + wr.w * 0.5, wr.y + wr.h * 0.5, '#ffd166', 32);
            audio.playWinner();
          }
        } else {
          state.effects.shake = Math.min(20, state.effects.shake + 7);
          spawnBurst(state.effects, tcx, tcy, target.color, 16);
          audio.playCrack(target.lives);
        }
      }
    }
  }
}

function checkNameplateHits() {
  if (state.winner) return;

  for (let e = 0; e < state.entities.length; e++) {
    const entity = state.entities[e];
    if (entity.type !== 'ball' || entity.isGrabbed) continue;
    const pos = entity.body.position;
    const r = entity.radius;

    let blocked = false;
    for (let i = 0; i < state.nameplates.length; i++) {
      const np = state.nameplates[i];
      if (np.out) continue;

      // Your own ball is safe — anyone ELSE'S ball can hit you (or your shields)!
      if (entity.ownerId && entity.ownerId === np.id) continue;

      // Archie's rule: orbiting shield balls block and bounce away incoming hits!
      if (np.shields) {
        for (let s = 0; s < np.shields.length; s++) {
          const sh = np.shields[s];
          if (!sh.active) continue;
          const dx = pos.x - sh.x;
          const dy = pos.y - sh.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= r + sh.radius) {
            sh.active = false;
            sh.respawnTimer = 5.5;
            // Bounce the ball right away from the shield orb!
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            const speed = Math.hypot(entity.body.velocity.x, entity.body.velocity.y) || 6;
            Matter.Body.setVelocity(entity.body, { x: nx * speed, y: ny * speed });
            entity.pulseScale = 0.7;
            spawnBurst(state.effects, sh.x, sh.y, '#e0f2fe', 14);
            audio.playShieldBlock();
            blocked = true;
            break;
          }
        }
        if (blocked) break;
      }

      if (np.hitCooldown > 0) continue;

      const rect = np.rect;

      const closestX = Math.max(rect.x, Math.min(pos.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(pos.y, rect.y + rect.h));
      const dist = Math.hypot(pos.x - closestX, pos.y - closestY);

      if (dist <= r) {
        np.lives = Math.max(0, (np.lives ?? 3) - 1);
        np.hitCooldown = 0.6;
        np.wobble = 1;

        const cx = rect.x + rect.w * 0.5;
        const cy = rect.y + rect.h * 0.5;

        if (np.lives <= 0) {
          np.out = true;
          spawnExplosion(state.effects, cx, cy, np.color);
          audio.playOut();

          // Remove the eliminated player's own ball too!
          const ownerBallIdx = state.entities.findIndex((b) => b.ownerId === np.id);
          if (ownerBallIdx !== -1) {
            removeEntityBody(state.physics, state.entities[ownerBallIdx]);
            state.entities.splice(ownerBallIdx, 1);
            if (ownerBallIdx <= e) e--;
          }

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
  if (state.race) {
    resizeRace(state.race, newBox);
  }
  if (state.basketball) {
    resizeBasketball(state.basketball, newBox);
  }
  if (state.football) {
    resizeFootball(state.football, newBox);
  }
  if (state.castle) {
    resizeCastle(state.castle);
  }
  if (state.builder) {
    resizeBuilder(state.builder);
  }
  if (state.lions) {
    resizeLions(state.lions);
  }
  if (state.lego) {
    resizeLego(state.lego);
  }
  if (state.coaster) {
    resizeCoaster(state.coaster, newBox);
  }
  if (state.moto) {
    resizeMoto(state.moto, newBox);
  }
  if (state.physics) {
    resizePhysics(state.physics, newBox, state.entities);
  }
  layoutNameplates();
}

function resetExperiment() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  clearEffects(state.effects);
  if (state.mode === 'nailsalon') {
    if (!state.nailsalon) state.nailsalon = createNailState();
    else resetNailSalon(state.nailsalon);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'moto') {
    if (!state.moto) state.moto = createMotoState(state.box);
    else resetMoto(state.moto, state.box);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'coaster') {
    if (!state.coaster) state.coaster = createCoasterState(state.box);
    else resetCoaster(state.coaster, state.box);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'lego') {
    if (!state.lego) state.lego = createLegoState();
    else resetLego(state.lego);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'lions') {
    if (!state.lions) state.lions = createLionsState();
    else resetLions(state.lions);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'builder') {
    if (!state.builder) state.builder = createBuilderState();
    else resetBuilder(state.builder);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'castle') {
    if (!state.castle) state.castle = createCastleState(state.box);
    else resetCastle(state.castle);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'football') {
    if (!state.football) state.football = createFootballState(state.box);
    else resetFootball(state.football, state.box, true);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'basketball') {
    if (!state.basketball) state.basketball = createBasketballState(state.box);
    else resetBasketball(state.basketball, state.box, true);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }
  if (state.mode === 'race') {
    if (!state.race) state.race = createRaceState(state.box);
    else resetRace(state.race, state.box);
    state.simTimeSec = 0;
    state.accumulatorMs = 0;
    return;
  }

  // Remove existing entity bodies
  for (let i = 0; i < state.entities.length; i++) {
    removeEntityBody(state.physics, state.entities[i]);
  }
  state.entities.length = 0;
  clearEffects(state.effects);
  resetEvents(state);
  initNameplates();

  // Spawn 5 color-matched balls — one for each kid, each with its own special move!
  const radius = Math.max(20, Math.round(computeBallRadius(state.box) * 0.86));
  const ringRadius = Math.max(radius * 2.1, Math.min(state.box.width, state.box.height) * 0.12);
  const count = CONFIG.nameplates.length;

  CONFIG.nameplates.forEach((cfg, idx) => {
    const theta = (Math.PI * 2 * idx) / count - Math.PI * 0.5;
    const bx = state.box.cx + Math.cos(theta) * ringRadius;
    const by = state.box.cy + Math.sin(theta) * ringRadius;
    const bCfg = cfg.ball || {};

    const ball = createBall(bx, by, radius, {
      ownerId: cfg.id,
      move: bCfg.move,
      label: bCfg.label,
      labelFont: bCfg.labelFont,
      angleDeg: bCfg.angleDeg ?? (idx * 72 + 24),
      speed: CONFIG.ball.initialSpeed * (0.94 + idx * 0.03),
      core: cfg.color,
      highlight: bCfg.highlight,
      mid: bCfg.mid,
      shadow: bCfg.shadow,
      glow: bCfg.glow,
      trailRgb: bCfg.trailRgb,
    });
    state.entities.push(ball);
    addEntityBody(state.physics, ball);
  });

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

function setMode(nextMode, updateUrl = true) {
  state.mode = nextMode;
  if (homeScreen) {
    homeScreen.classList.toggle('is-hidden', nextMode !== 'home');
  }
  if (updateUrl && typeof window !== 'undefined' && window.history?.pushState) {
    const nextUrl = nextMode === 'home' ? window.location.pathname : `${window.location.pathname}?game=${encodeURIComponent(nextMode)}`;
    window.history.pushState({ mode: nextMode }, '', nextUrl);
  }
  if (nextMode !== 'home') {
    resetExperiment();
  }
}

function buildHomeGrid() {
  if (!gameGrid) return;
  gameGrid.innerHTML = '';
  for (const g of GAMES) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'game-tile';
    tile.setAttribute('role', 'listitem');
    tile.style.setProperty('--accent', g.accent);
    tile.innerHTML = `<span class="game-tile-icon" aria-hidden="true">${g.icon}</span><span class="game-tile-name">${g.name}</span><span class="game-tile-blurb">${g.blurb}</span>`;
    tile.addEventListener('click', () => {
      audio.unlock();
      setMode(g.id);
    });
    gameGrid.appendChild(tile);
  }
}

function init() {
  sizeCanvas();
  buildHomeGrid();
  state.physics = createPhysics(state.box, handleCollision);
  setMode(state.mode);

  setupInput(canvas, state);
  setupRaceInput(canvas, state);
  setupBasketballInput(canvas, state);
  setupFootballInput(canvas, state);
  setupCastleInput(canvas, state);
  setupBuilderInput(canvas, state);
  setupLionsInput(canvas, state);
  setupLegoInput(canvas, state);
  setupCoasterInput(canvas, state);
  setupMotoInput(canvas, state);
  setupNailInput(canvas, state);

  // Controls
  if (btnHome) {
    btnHome.addEventListener('click', () => {
      audio.unlock();
      setMode(state.mode === 'home' ? 'newgame' : 'home');
    });
  }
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
    if (state.mode === 'builder' && state.builder && key >= '0' && key <= '9') {
      const idx = key === '0' ? 9 : Number(key) - 1;
      if (idx >= 0 && idx < PALETTE.length) state.builder.selected = idx;
    }
    if (state.mode === 'lego' && state.lego && key >= '0' && key <= '9') {
      const idx = key === '0' ? 9 : Number(key) - 1;
      if (idx >= 0 && idx < LEGO_PALETTE.length) state.lego.selected = idx;
    }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'e', 'q', 'shift', 'enter'].includes(key)) {
      if (key.startsWith('arrow')) event.preventDefault();
      audio.unlock();
      if (state.race) state.race.keys.add(key);
      if (state.basketball) state.basketball.keys.add(key);
      if (state.football) state.football.keys.add(key);
      if (state.castle) state.castle.keys.add(key);
      if (state.lions) state.lions.keys.add(key);
      if (state.lego) state.lego.keys.add(key);
      if (state.coaster) state.coaster.keys.add(key);
      if (state.moto) state.moto.keys.add(key);
    }

    if (event.code === 'Space') {
      event.preventDefault();
      audio.unlock();
      togglePause();
    } else if (key === 'h') {
      audio.unlock();
      setMode(state.mode === 'home' ? 'newgame' : 'home');
    } else if (key === 'r') {
      audio.unlock();
      resetExperiment();
    } else if (key === 'm') {
      toggleMute();
    } else if (key === 'f') {
      toggleFullscreen();
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (state.race) state.race.keys.delete(key);
    if (state.basketball) state.basketball.keys.delete(key);
    if (state.football) state.football.keys.delete(key);
    if (state.castle) state.castle.keys.delete(key);
    if (state.lions) state.lions.delete?.(key);
    if (state.lions) state.lions.keys.delete(key);
    if (state.lego) state.lego.keys.delete(key);
    if (state.coaster) state.coaster.keys.delete(key);
    if (state.moto) state.moto.keys.delete(key);
  });

  // Responsive resizing
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    sizeCanvas();
    resizeTimer = setTimeout(sizeCanvas, 60);
  });

  window.addEventListener('popstate', () => {
    const g = new URLSearchParams(window.location.search).get('game');
    setMode(g && g !== 'home' ? g : 'home', false);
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
        if (state.mode === 'nailsalon' && state.nailsalon) {
          updateNailSalon(state.nailsalon, state.effects, fixedDtSec);
        } else if (state.mode === 'newgame' || state.mode === 'home') {
          // static screen
        } else if (state.mode === 'moto' && state.moto) {
          updateMoto(state.moto, state.effects, fixedDtSec);
        } else if (state.mode === 'coaster' && state.coaster) {
          updateCoaster(state.coaster, state.effects, fixedDtSec);
        } else if (state.mode === 'lego' && state.lego) {
          updateLego(state.lego, state.effects, fixedDtSec);
        } else if (state.mode === 'lions' && state.lions) {
          updateLions(state.lions, state.effects, fixedDtSec);
        } else if (state.mode === 'builder' && state.builder) {
          updateBuilder(state.builder, fixedDtSec);
        } else if (state.mode === 'castle' && state.castle) {
          updateCastle(state.castle, state.effects, fixedDtSec);
        } else if (state.mode === 'football' && state.football) {
          updateFootball(state.football, state.effects, fixedDtSec);
        } else if (state.mode === 'basketball' && state.basketball) {
          updateBasketball(state.basketball, state.effects, fixedDtSec);
        } else if (state.mode === 'race' && state.race) {
          updateRace(state.race, state.effects, fixedDtSec);
        } else {
          stepPhysics(state.physics, state.entities);
          updateNameplates(fixedDtSec);
          checkNameplateHits();
          updateEvents(state, fixedDtSec, state.simTimeSec);
          for (let i = 0; i < state.entities.length; i++) {
            updateEntityVisuals(state.entities[i], fixedDtSec, state.simTimeSec);
          }
        }
        state.simTimeSec += fixedDtSec;
        updateEffects(state.effects, fixedDtSec);
        state.accumulatorMs -= fixedDtMs;
        steps++;
      }
    }

    if (state.mode === 'newgame') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    } else if (state.mode === 'nailsalon' && state.nailsalon) {
      renderNailSalon(ctx, viewWidth, viewHeight, state.box, state.nailsalon, state.effects);
    } else if (state.mode === 'home') {
      ctx.fillStyle = '#091225';
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    } else if (state.mode === 'moto' && state.moto) {
      renderMoto(ctx, viewWidth, viewHeight, state.box, state.moto, state.effects);
    } else if (state.mode === 'coaster' && state.coaster) {
      renderCoaster(ctx, viewWidth, viewHeight, state.box, state.coaster, state.effects);
    } else if (state.mode === 'lego' && state.lego) {
      renderLego(ctx, viewWidth, viewHeight, state.box, state.lego, state.effects);
    } else if (state.mode === 'lions' && state.lions) {
      renderLions(ctx, viewWidth, viewHeight, state.box, state.lions, state.effects);
    } else if (state.mode === 'builder' && state.builder) {
      renderBuilder(ctx, viewWidth, viewHeight, state.box, state.builder, state.effects);
    } else if (state.mode === 'castle' && state.castle) {
      renderCastle(ctx, viewWidth, viewHeight, state.box, state.castle, state.effects);
    } else if (state.mode === 'football' && state.football) {
      renderFootball(ctx, viewWidth, viewHeight, state.box, state.football, state.effects);
    } else if (state.mode === 'basketball' && state.basketball) {
      renderBasketball(ctx, viewWidth, viewHeight, state.box, state.basketball, state.effects);
    } else if (state.mode === 'race' && state.race) {
      renderRace(ctx, viewWidth, viewHeight, state.box, state.race, state.effects);
    } else {
      renderScene(ctx, viewWidth, viewHeight, state, state.simTimeSec);
    }
    state.rafId = requestAnimationFrame(frame);
  }

  state.rafId = requestAnimationFrame(frame);
}

init();

// Expose state cleanly for HMR / live inspection during collaboration
window.__CHAMBERS_LAB__ = state;
