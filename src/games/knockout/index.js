import Matter from 'matter-js';
import { CONFIG } from '../../shared/config.js';
import { audio } from '../../shared/audio.js';
import { computeBox } from '../../shared/box.js';
import {
  createEffects,
  clearEffects,
  spawnImpactPulse,
  spawnBurst,
  spawnExplosion,
  updateEffects,
} from '../../shared/effects.js';
import { computeBallRadius, createBall, updateEntityVisuals } from './entities.js';
import { updateEvents, resetEvents } from './events.js';
import {
  createPhysics,
  resizePhysics,
  stepPhysics,
  addEntityBody,
  removeEntityBody,
} from './physics.js';
import { renderScene } from './renderer.js';
import { setupInput } from './input.js';

export const meta = {
  id: 'knockout',
  name: 'Bouncing Balls',
  icon: '⚡',
  blurb: 'The original bouncing ball and family nameplate knockout arena.',
  accent: '#38bdf8',
  authors: ['Family'],
  order: 2,
};

export function mount(ctx) {
  let width = ctx.width;
  let height = ctx.height;

  const state = {
    mode: 'knockout',
    box: computeBox(width, height),
    physics: null,
    entities: [],
    nameplates: [],
    winner: null,
    controlledId: null,
    keys: new Set(),
    effects: createEffects(),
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

          const distCenter = Math.hypot(cx - box.cx, cy - box.cy);
          if (distCenter < 115) continue;

          const overlaps = placed.some(
            (p) => Math.abs(cx - p.cx) < w + 24 && Math.abs(cy - p.cy) < h + 24
          );
          if (!overlaps) break;
        }

        np.relX = box.width > 0 ? (x + w * 0.5 - box.left) / box.width : 0.5;
        np.relY = box.height > 0 ? (y + h * 0.5 - box.top) / box.height : 0.5;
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
    const controlled =
      state.nameplates.find((p) => !p.out && p.id === state.controlledId) ||
      state.nameplates.find((p) => !p.out);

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
        if (entity.ownerId && entity.ownerId === np.id) continue;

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

    const pan = state.box.width > 0 ? ((x - state.box.cx) / (state.box.width * 0.5)) * 0.75 : 0;
    audio.playBounce(effectiveSpeed, pan, side);
  }

  function reset() {
    for (let i = 0; i < state.entities.length; i++) {
      removeEntityBody(state.physics, state.entities[i]);
    }
    state.entities.length = 0;
    clearEffects(state.effects);
    resetEvents(state);
    initNameplates();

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
  }

  state.physics = createPhysics(state.box, handleCollision);
  setupInput(ctx.canvas, state, ctx.signal);
  reset();

  return {
    update(dt) {
      stepPhysics(state.physics, state.entities);
      updateNameplates(dt);
      checkNameplateHits();
      updateEvents(state, dt, state.simTimeSec);
      for (let i = 0; i < state.entities.length; i++) {
        updateEntityVisuals(state.entities[i], dt, state.simTimeSec);
      }
      state.simTimeSec += dt;
      updateEffects(state.effects, dt);
    },
    render(drawCtx) {
      renderScene(drawCtx, width, height, state, state.simTimeSec);
    },
    resize(nextW, nextH) {
      width = nextW;
      height = nextH;
      state.box = computeBox(width, height);
      resizePhysics(state.physics, state.box, state.entities);
      layoutNameplates();
    },
    reset,
    destroy() {
      state.mode = null;
      if (state.physics?.engine) {
        Matter.Engine.clear(state.physics.engine);
      }
    },
  };
}
