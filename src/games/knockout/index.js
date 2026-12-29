import Matter from 'matter-js';
import { CONFIG, computeBox } from './config.js';
import { audio } from '../../shared/audio.js';
import { createJsonStore } from '../../shared/storage.js';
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
  blurb: 'Pick your family fighter! Parry speeding balls, grab Arena Orbs, and survive Sudden Death—or switch to Classic Sandbox.',
  accent: '#38bdf8',
  authors: ['Family'],
  category: 'battles',
  order: 2,
};

const PARRY_COOLDOWN = 1.75;
const DASH_COOLDOWN = 2.3;
const DASH_DURATION = 0.16;
const DASH_SPEED = 900;
const ORB_WARN_TIME = 1.2;
const ORB_LIFETIME = 8.5;

const ORB_TYPES = [
  { type: 'shield', icon: '🛡️', label: 'SHIELDS FULL!', color: '#38bdf8' },
  { type: 'overdrive', icon: '⚡', label: 'OVERDRIVE!', color: '#facc15' },
  { type: 'magnet', icon: '🧲', label: 'HOMING BALL!', color: '#f472b6' },
];

const recordStore = createJsonStore('knockout-records-v1', {
  defaultValue: () => ({ wins: {}, bestScore: 0 }),
  sanitize: (raw) => {
    if (!raw || typeof raw !== 'object') return { wins: {}, bestScore: 0 };
    const wins = {};
    if (raw.wins && typeof raw.wins === 'object') {
      for (const cfg of CONFIG.nameplates) {
        const v = Number(raw.wins[cfg.id]);
        if (Number.isFinite(v) && v > 0) wins[cfg.id] = Math.floor(v);
      }
    }
    const bestScore = Number(raw.bestScore);
    return {
      wins,
      bestScore: Number.isFinite(bestScore) && bestScore > 0 ? Math.floor(bestScore) : 0,
    };
  },
});

export function mount(ctx) {
  let width = ctx.width;
  let height = ctx.height;

  const state = {
    mode: 'knockout',
    playMode: 'arena', // 'arena' | 'sandbox'
    phase: 'select', // 'select' | 'playing' | 'finished'
    arenaPhase: 1, // 1 = Opening Clash, 2 = Power Orbs, 3 = Sudden Death
    phaseBanner: '',
    phaseBannerTimer: 0,
    box: computeBox(width, height),
    baseBox: computeBox(width, height),
    shrinkAmount: 0,
    shrinkSyncTimer: 0,
    physics: null,
    entities: [],
    nameplates: [],
    orbs: [],
    orbSpawnTimer: 5.5,
    winner: null,
    controlledId: 'rocky',
    keys: new Set(),
    effects: createEffects(),
    simTimeSec: 0,
    hitStop: 0,
    // Player Arena stats
    score: 0,
    parries: 0,
    kos: 0,
    orbsCollected: 0,
    isNewBest: false,
    records: recordStore.load(),
    // UI hitboxes populated by renderer
    ui: {
      modeBtn: null,
      selectCards: [],
      rematchBtn: null,
      fighterBtn: null,
    },
    actions: {},
  };

  function spawnPopText(x, y, text, color) {
    if (!state.effects.popTexts) state.effects.popTexts = [];
    state.effects.popTexts.push({
      x,
      y,
      text,
      color,
      age: 0,
      duration: 0.85,
    });
  }

  function layoutNameplates(rescatter = false) {
    const box = state.box;
    const w = 122;
    const h = 44;
    const margin = 24;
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
          if (distCenter < 110) continue;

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
      parryCooldown: 0,
      dashCooldown: 0,
      dashTimer: 0,
      dashInvuln: 0,
      dashVx: 0,
      dashVy: 0,
      lastMoveDx: 1,
      lastMoveDy: 0,
      overdriveTimer: 0,
      magnetTimer: 0,
      dashTrails: [],
      aiDriftAngle: Math.random() * Math.PI * 2,
      aiDriftTimer: 0.5 + Math.random() * 1.2,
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

  function getControlledPlayer() {
    return (
      state.nameplates.find((p) => !p.out && p.id === state.controlledId) ||
      (state.playMode === 'sandbox' ? state.nameplates.find((p) => !p.out) : null)
    );
  }

  function finishMatch(winnerNp) {
    state.winner = winnerNp;
    state.phase = 'finished';
    const wr = winnerNp.rect;
    spawnBurst(state.effects, wr.x + wr.w * 0.5, wr.y + wr.h * 0.5, '#ffd166', 34);
    audio.playWinner();

    if (state.playMode === 'arena') {
      if (winnerNp.id === state.controlledId) {
        state.score += 500;
      }
      state.score += Math.round(state.simTimeSec * 8);
      state.records.wins[winnerNp.id] = (state.records.wins[winnerNp.id] || 0) + 1;
      state.isNewBest = state.score > state.records.bestScore;
      if (state.isNewBest) {
        state.records.bestScore = state.score;
      }
      recordStore.save(state.records);
    }
  }

  function eliminateNameplate(target, killerOwnerId = null) {
    target.out = true;
    const tcx = target.rect.x + target.rect.w * 0.5;
    const tcy = target.rect.y + target.rect.h * 0.5;
    spawnExplosion(state.effects, tcx, tcy, target.color);
    audio.playOut();

    if (state.playMode === 'arena' && killerOwnerId === state.controlledId && target.id !== state.controlledId) {
      state.kos += 1;
      state.score += 300;
      spawnPopText(tcx, tcy - 26, 'KO! +300', '#ffd166');
    }

    const ownerBallIdx = state.entities.findIndex((ent) => ent.ownerId === target.id && !ent.parriedBy);
    if (ownerBallIdx !== -1) {
      removeEntityBody(state.physics, state.entities[ownerBallIdx]);
      state.entities.splice(ownerBallIdx, 1);
    }

    const remaining = state.nameplates.filter((p) => !p.out);
    if (remaining.length === 1) {
      finishMatch(remaining[0]);
    } else if (state.playMode === 'arena' && remaining.length === 2 && state.arenaPhase < 3) {
      enterSuddenDeath();
    }
  }

  function enterSuddenDeath() {
    state.arenaPhase = 3;
    state.phaseBanner = '🔥 SUDDEN DEATH — WALLS CLOSING IN! 🔥';
    state.phaseBannerTimer = 2.6;
    spawnPopText(state.box.cx, state.box.cy - 20, 'SUDDEN DEATH!', '#f87171');
    for (const ent of state.entities) {
      if (ent.type === 'ball') {
        ent.targetSpeed = Math.min(CONFIG.physics.maxSpeed, Math.max(ent.targetSpeed || 450, 620));
      }
    }
  }

  function triggerParry() {
    if (state.playMode !== 'arena' || state.phase !== 'playing') return;
    const player = getControlledPlayer();
    if (!player || player.parryCooldown > 0) return;

    audio.unlock();
    player.parryCooldown = PARRY_COOLDOWN;
    const cx = player.rect.x + player.rect.w * 0.5;
    const cy = player.rect.y + player.rect.h * 0.5;
    const deflectRadius = 138;
    const sweetSpotRadius = 100;
    const tickScale = CONFIG.physics.fixedDt / 1000;

    state.effects.pulses.push({
      x: cx,
      y: cy,
      age: 0,
      duration: 0.32,
      maxRadius: deflectRadius,
      intensity: 1.25,
      color: '#38bdf8',
    });
    audio.playShockwave();

    let gotPerfect = false;
    let gotDeflect = false;

    for (let i = 0; i < state.entities.length; i++) {
      const entity = state.entities[i];
      if (entity.type !== 'ball' || entity.isGrabbed) continue;
      if (entity.ownerId === player.id) continue;

      const pos = entity.body.position;
      const dx = pos.x - cx;
      const dy = pos.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > deflectRadius + entity.radius) continue;

      const isPerfect = dist <= sweetSpotRadius + entity.radius;
      const speed = Math.min(
        CONFIG.physics.maxSpeed,
        Math.max(entity.targetSpeed || CONFIG.ball.initialSpeed, isPerfect ? 760 : 540) + (isPerfect ? 140 : 60)
      );

      let dirX = dist > 0.001 ? dx / dist : 1;
      let dirY = dist > 0.001 ? dy / dist : 0;

      if (isPerfect) {
        gotPerfect = true;
        // Aim counter-shot directly at the nearest living rival!
        let nearest = null;
        let bestD = Infinity;
        for (const rival of state.nameplates) {
          if (rival.out || rival.id === player.id) continue;
          const rcx = rival.rect.x + rival.rect.w * 0.5;
          const rcy = rival.rect.y + rival.rect.h * 0.5;
          const d = Math.hypot(rcx - pos.x, rcy - pos.y);
          if (d < bestD) {
            bestD = d;
            nearest = { x: rcx, y: rcy };
          }
        }
        if (nearest && bestD > 1) {
          dirX = (nearest.x - pos.x) / bestD;
          dirY = (nearest.y - pos.y) / bestD;
        }
        entity.parriedBy = player.id;
        entity.parryTimer = 2.6;
        entity.colors = {
          ...entity.colors,
          core: '#facc15',
          highlight: '#fef9c3',
          glow: 'rgba(250, 204, 21, 0.75)',
          trailRgb: '250, 204, 21',
        };
        spawnBurst(state.effects, pos.x, pos.y, '#facc15', 16);
      } else {
        gotDeflect = true;
        spawnBurst(state.effects, pos.x, pos.y, '#7dd3fc', 10);
      }

      entity.targetSpeed = speed;
      Matter.Body.setVelocity(entity.body, {
        x: dirX * speed * tickScale,
        y: dirY * speed * tickScale,
      });
      entity.pulseScale = 0.95;
    }

    if (gotPerfect) {
      state.parries += 1;
      state.score += 250;
      state.hitStop = 0.045;
      state.effects.shake = Math.min(20, state.effects.shake + 8);
      spawnPopText(cx, cy - 36, 'PARRY! +250', '#facc15');
      audio.playShieldBlock();
    } else if (gotDeflect) {
      state.score += 75;
      spawnPopText(cx, cy - 30, 'DEFLECT +75', '#7dd3fc');
    }
  }

  function triggerDash(aimPt = null) {
    if (state.playMode !== 'arena' || state.phase !== 'playing') return;
    const player = getControlledPlayer();
    if (!player || player.dashCooldown > 0) return;

    audio.unlock();
    let dx = 0;
    let dy = 0;
    if (state.keys.has('arrowleft') || state.keys.has('a')) dx -= 1;
    if (state.keys.has('arrowright') || state.keys.has('d')) dx += 1;
    if (state.keys.has('arrowup') || state.keys.has('w')) dy -= 1;
    if (state.keys.has('arrowdown') || state.keys.has('s')) dy += 1;

    if (dx === 0 && dy === 0 && aimPt) {
      const cx = player.rect.x + player.rect.w * 0.5;
      const cy = player.rect.y + player.rect.h * 0.5;
      dx = aimPt.x - cx;
      dy = aimPt.y - cy;
    }
    if (dx === 0 && dy === 0) {
      dx = player.lastMoveDx || 1;
      dy = player.lastMoveDy || 0;
    }

    const len = Math.hypot(dx, dy) || 1;
    player.dashVx = (dx / len) * DASH_SPEED;
    player.dashVy = (dy / len) * DASH_SPEED;
    player.dashTimer = DASH_DURATION;
    player.dashInvuln = 0.24;
    player.dashCooldown = DASH_COOLDOWN;
    spawnBurst(state.effects, player.rect.x + player.rect.w * 0.5, player.rect.y + player.rect.h * 0.5, player.color, 12);
    audio.playTone?.({ type: 'sawtooth', freq: 520, endFreq: 210, duration: 0.12, volume: 0.12 });
  }

  function spawnArenaOrb() {
    if (state.orbs.length >= 2) return;
    const box = state.box;
    const pad = 75;
    const x = box.left + pad + Math.random() * Math.max(40, box.width - pad * 2);
    const y = box.top + pad + Math.random() * Math.max(40, box.height - pad * 2);
    const pick = ORB_TYPES[Math.floor(Math.random() * ORB_TYPES.length)];
    state.orbs.push({
      ...pick,
      x,
      y,
      r: 18,
      age: 0,
      ready: false,
    });
  }

  function applyOrb(np, orb) {
    const cx = np.rect.x + np.rect.w * 0.5;
    const cy = np.rect.y + np.rect.h * 0.5;
    spawnBurst(state.effects, orb.x, orb.y, orb.color, 18);
    audio.playShieldBlock();

    if (orb.type === 'shield') {
      for (const sh of np.shields) {
        sh.active = true;
        sh.respawnTimer = 0;
      }
    } else if (orb.type === 'overdrive') {
      np.overdriveTimer = 6.0;
      const myBall = state.entities.find((b) => b.ownerId === np.id);
      if (myBall) {
        myBall.targetSpeed = Math.min(CONFIG.physics.maxSpeed, (myBall.targetSpeed || 450) + 180);
        myBall.pulseScale = 1;
      }
    } else if (orb.type === 'magnet') {
      np.magnetTimer = 5.0;
    }

    if (np.id === state.controlledId) {
      state.orbsCollected += 1;
      state.score += 150;
      spawnPopText(cx, cy - 30, `${orb.label} +150`, orb.color);
    } else {
      spawnPopText(cx, cy - 26, orb.label, orb.color);
    }
  }

  function updateArenaPacing(dt) {
    if (state.playMode !== 'arena' || state.phase !== 'playing') return;

    if (state.arenaPhase === 1 && state.simTimeSec >= 14) {
      state.arenaPhase = 2;
      state.phaseBanner = '✨ PHASE 2: ARENA POWER ORBS ✨';
      state.phaseBannerTimer = 2.4;
      spawnArenaOrb();
    } else if (state.arenaPhase < 3 && state.simTimeSec >= 34) {
      enterSuddenDeath();
    }

    // Spawn Arena Orbs in Phase 2 & 3
    if (state.arenaPhase >= 2) {
      state.orbSpawnTimer -= dt;
      if (state.orbSpawnTimer <= 0) {
        state.orbSpawnTimer = state.arenaPhase === 3 ? 6.0 : 7.5;
        spawnArenaOrb();
      }
    }

    // Update Orbs & check pickup
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const orb = state.orbs[i];
      orb.age += dt;
      if (orb.age >= ORB_WARN_TIME) orb.ready = true;
      if (orb.age >= ORB_WARN_TIME + ORB_LIFETIME) {
        state.orbs.splice(i, 1);
        continue;
      }
      if (!orb.ready) continue;

      let taken = false;
      for (const np of state.nameplates) {
        if (np.out) continue;
        const r = np.rect;
        const cx = Math.max(r.x, Math.min(orb.x, r.x + r.w));
        const cy = Math.max(r.y, Math.min(orb.y, r.y + r.h));
        if (Math.hypot(orb.x - cx, orb.y - cy) <= orb.r + 6) {
          applyOrb(np, orb);
          state.orbs.splice(i, 1);
          taken = true;
          break;
        }
      }
      if (taken) continue;
    }

    // Sudden Death: smoothly shrink arena walls inward
    if (state.arenaPhase === 3) {
      const maxShrinkX = Math.min(115, state.baseBox.width * 0.16);
      const maxShrinkY = Math.min(85, state.baseBox.height * 0.16);
      state.shrinkAmount = Math.min(1, state.shrinkAmount + dt * 0.045);
      const sx = maxShrinkX * state.shrinkAmount;
      const sy = maxShrinkY * state.shrinkAmount;
      state.box = {
        x: state.baseBox.x + sx,
        y: state.baseBox.y + sy,
        width: Math.max(220, state.baseBox.width - sx * 2),
        height: Math.max(180, state.baseBox.height - sy * 2),
        left: state.baseBox.left + sx,
        right: state.baseBox.right - sx,
        top: state.baseBox.top + sy,
        bottom: state.baseBox.bottom - sy,
        cx: state.baseBox.cx,
        cy: state.baseBox.cy,
      };
      state.shrinkSyncTimer += dt;
      if (state.shrinkSyncTimer >= 0.18) {
        state.shrinkSyncTimer = 0;
        resizePhysics(state.physics, state.box, state.entities);
      }
    }
  }

  function updateNameplates(dt) {
    const controlled = getControlledPlayer();
    const box = state.box;

    // Player keyboard movement & dash
    if (controlled && state.phase === 'playing' && !state.winner) {
      const r = controlled.rect;
      if (controlled.dashTimer > 0) {
        controlled.dashTimer = Math.max(0, controlled.dashTimer - dt);
        r.x += controlled.dashVx * dt;
        r.y += controlled.dashVy * dt;
        controlled.dashTrails.push({ x: r.x, y: r.y, w: r.w, h: r.h, life: 0.22 });
      } else if (state.keys && state.keys.size > 0) {
        const speed = (state.playMode === 'arena' ? 375 : 340) * dt;
        let dx = 0;
        let dy = 0;
        if (state.keys.has('arrowleft') || state.keys.has('a')) dx -= 1;
        if (state.keys.has('arrowright') || state.keys.has('d')) dx += 1;
        if (state.keys.has('arrowup') || state.keys.has('w')) dy -= 1;
        if (state.keys.has('arrowdown') || state.keys.has('s')) dy += 1;
        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          controlled.lastMoveDx = dx / len;
          controlled.lastMoveDy = dy / len;
          r.x += (dx / len) * speed;
          r.y += (dy / len) * speed;
        }
      }
      r.x = Math.max(box.left + 8, Math.min(box.right - r.w - 8, r.x));
      r.y = Math.max(box.top + 8, Math.min(box.bottom - r.h - 8, r.y));
      controlled.relX = box.width > 0 ? (r.x + r.w * 0.5 - box.left) / box.width : 0.5;
      controlled.relY = box.height > 0 ? (r.y + r.h * 0.5 - box.top) / box.height : 0.5;
    }

    // Update all nameplates (AI evasion in Arena mode, cooldowns, shields)
    for (let i = 0; i < state.nameplates.length; i++) {
      const np = state.nameplates[i];
      if (np.hitCooldown > 0) np.hitCooldown = Math.max(0, np.hitCooldown - dt);
      if (np.wobble > 0) np.wobble = Math.max(0, np.wobble - dt * 2.6);
      if (np.parryCooldown > 0) np.parryCooldown = Math.max(0, np.parryCooldown - dt);
      if (np.dashCooldown > 0) np.dashCooldown = Math.max(0, np.dashCooldown - dt);
      if (np.dashInvuln > 0) np.dashInvuln = Math.max(0, np.dashInvuln - dt);
      if (np.overdriveTimer > 0) np.overdriveTimer = Math.max(0, np.overdriveTimer - dt);
      if (np.magnetTimer > 0) np.magnetTimer = Math.max(0, np.magnetTimer - dt);

      for (let t = np.dashTrails.length - 1; t >= 0; t--) {
        np.dashTrails[t].life -= dt;
        if (np.dashTrails[t].life <= 0) np.dashTrails.splice(t, 1);
      }

      if (np.out) continue;

      // Light AI evasion for rival nameplates in Arena Mode so they feel alive
      if (state.playMode === 'arena' && state.phase === 'playing' && np.id !== state.controlledId) {
        const r = np.rect;
        const cx = r.x + r.w * 0.5;
        const cy = r.y + r.h * 0.5;
        let steerX = 0;
        let steerY = 0;

        // Dodge nearby dangerous balls
        for (const ent of state.entities) {
          if (ent.type !== 'ball') continue;
          const effOwner = ent.parriedBy || ent.ownerId;
          if (effOwner === np.id) continue;
          const dx = cx - ent.body.position.x;
          const dy = cy - ent.body.position.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 145 && dist > 1) {
            steerX += (dx / dist) * (1 - dist / 145) * 2.2;
            steerY += (dy / dist) * (1 - dist / 145) * 2.2;
          }
        }

        // Pull gently toward a ready Arena Orb if nearby
        const readyOrb = state.orbs.find((o) => o.ready);
        if (readyOrb) {
          const odx = readyOrb.x - cx;
          const ody = readyOrb.y - cy;
          const od = Math.hypot(odx, ody);
          if (od < 230 && od > 1) {
            steerX += (odx / od) * 0.65;
            steerY += (ody / od) * 0.65;
          }
        }

        np.aiDriftTimer -= dt;
        if (np.aiDriftTimer <= 0) {
          np.aiDriftTimer = 1.1 + Math.random() * 1.4;
          np.aiDriftAngle = Math.random() * Math.PI * 2;
        }
        steerX += Math.cos(np.aiDriftAngle) * 0.35;
        steerY += Math.sin(np.aiDriftAngle) * 0.35;

        const slen = Math.hypot(steerX, steerY) || 1;
        const aiSpeed = 125 * dt;
        r.x = Math.max(box.left + 12, Math.min(box.right - r.w - 12, r.x + (steerX / slen) * aiSpeed));
        r.y = Math.max(box.top + 12, Math.min(box.bottom - r.h - 12, r.y + (steerY / slen) * aiSpeed));
        np.relX = box.width > 0 ? (r.x + r.w * 0.5 - box.left) / box.width : 0.5;
        np.relY = box.height > 0 ? (r.y + r.h * 0.5 - box.top) / box.height : 0.5;
      } else {
        // Keep clamped when Sudden Death shrinks box
        const r = np.rect;
        r.x = Math.max(box.left + 8, Math.min(box.right - r.w - 8, r.x));
        r.y = Math.max(box.top + 8, Math.min(box.bottom - r.h - 8, r.y));
      }

      // Orbiting shields
      if (!np.shields) continue;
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

    // Classic drag-bonk only in Sandbox mode (disabled in Arena mode so skill matters!)
    if (state.playMode === 'sandbox' && controlled && !state.winner) {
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
          if (target.lives <= 0) {
            eliminateNameplate(target, controlled.id);
          } else {
            state.effects.shake = Math.min(20, state.effects.shake + 7);
            spawnBurst(state.effects, b.x + b.w * 0.5, b.y + b.h * 0.5, target.color, 16);
            audio.playCrack(target.lives);
          }
        }
      }
    }
  }

  function updateParriedAndMagnetBalls(dt) {
    const tickScale = CONFIG.physics.fixedDt / 1000;
    for (const ent of state.entities) {
      if (ent.type !== 'ball') continue;

      if (ent.parryTimer > 0) {
        ent.parryTimer -= dt;
        if (ent.parryTimer <= 0) {
          ent.parriedBy = null;
          // Restore owner colors
          const cfg = CONFIG.nameplates.find((c) => c.id === ent.ownerId);
          if (cfg) {
            const bCfg = cfg.ball || {};
            ent.colors.core = cfg.color;
            ent.colors.highlight = bCfg.highlight || CONFIG.colors.ballHighlight;
            ent.colors.glow = bCfg.glow || CONFIG.colors.ballGlow;
            ent.colors.trailRgb = bCfg.trailRgb || CONFIG.colors.trailRgb;
          }
        }
      }

      // Magnet orb effect: steer owner's ball subtly toward closest rival
      const ownerNp = state.nameplates.find((n) => n.id === ent.ownerId && !n.out);
      if (ownerNp && ownerNp.magnetTimer > 0 && !ent.isGrabbed) {
        let nearest = null;
        let bestD = Infinity;
        for (const rival of state.nameplates) {
          if (rival.out || rival.id === ownerNp.id) continue;
          const d = Math.hypot(
            rival.rect.x + rival.rect.w * 0.5 - ent.body.position.x,
            rival.rect.y + rival.rect.h * 0.5 - ent.body.position.y
          );
          if (d < bestD) {
            bestD = d;
            nearest = rival;
          }
        }
        if (nearest && bestD > 1) {
          const tx = nearest.rect.x + nearest.rect.w * 0.5 - ent.body.position.x;
          const ty = nearest.rect.y + nearest.rect.h * 0.5 - ent.body.position.y;
          const spd = Math.hypot(ent.body.velocity.x, ent.body.velocity.y) || (420 * tickScale);
          const nx = ent.body.velocity.x + (tx / bestD) * spd * 1.8 * dt;
          const ny = ent.body.velocity.y + (ty / bestD) * spd * 1.8 * dt;
          const nlen = Math.hypot(nx, ny) || 1;
          Matter.Body.setVelocity(ent.body, { x: (nx / nlen) * spd, y: (ny / nlen) * spd });
        }
      }
    }
  }

  function checkNameplateHits() {
    if (state.winner || state.phase !== 'playing') return;

    for (let e = 0; e < state.entities.length; e++) {
      const entity = state.entities[e];
      if (entity.type !== 'ball' || entity.isGrabbed) continue;
      const pos = entity.body.position;
      const r = entity.radius;
      const effectiveOwner = entity.parriedBy || entity.ownerId;

      let blocked = false;
      for (let i = 0; i < state.nameplates.length; i++) {
        const np = state.nameplates[i];
        if (np.out) continue;
        if (effectiveOwner && effectiveOwner === np.id) continue;
        if (np.dashInvuln > 0) continue;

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
          np.hitCooldown = 0.65;
          np.wobble = 1;

          if (np.lives <= 0) {
            const prevLen = state.entities.length;
            eliminateNameplate(np, effectiveOwner);
            if (state.entities.length < prevLen) e = Math.max(-1, e - 1);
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

  function startMatch(fighterId = null) {
    if (fighterId) state.controlledId = fighterId;

    for (let i = 0; i < state.entities.length; i++) {
      removeEntityBody(state.physics, state.entities[i]);
    }
    state.entities.length = 0;
    clearEffects(state.effects);
    resetEvents(state);

    state.baseBox = computeBox(width, height);
    state.box = { ...state.baseBox };
    state.shrinkAmount = 0;
    state.shrinkSyncTimer = 0;
    resizePhysics(state.physics, state.box, state.entities);

    state.orbs = [];
    state.orbSpawnTimer = 5.5;
    state.arenaPhase = 1;
    state.phaseBanner = state.playMode === 'arena' ? '⚡ PHASE 1: OPENING CLASH ⚡' : '';
    state.phaseBannerTimer = state.playMode === 'arena' ? 2.0 : 0;
    state.score = 0;
    state.parries = 0;
    state.kos = 0;
    state.orbsCollected = 0;
    state.isNewBest = false;
    state.hitStop = 0;
    state.simTimeSec = 0;
    state.phase = 'playing';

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
  }

  function showFighterSelect() {
    state.playMode = 'arena';
    startMatch(state.controlledId);
    state.phase = 'select';
    state.phaseBanner = '';
    state.phaseBannerTimer = 0;
  }

  function togglePlayMode() {
    state.playMode = state.playMode === 'arena' ? 'sandbox' : 'arena';
    if (state.playMode === 'sandbox') {
      startMatch(state.controlledId);
    } else {
      showFighterSelect();
    }
  }

  function reset() {
    if (state.playMode === 'arena') {
      startMatch(state.controlledId);
    } else {
      startMatch(state.controlledId);
    }
  }

  state.actions = {
    startMatch,
    showFighterSelect,
    togglePlayMode,
    triggerParry,
    triggerDash,
  };

  state.physics = createPhysics(state.box, handleCollision);
  setupInput(ctx.canvas, state, ctx.signal);
  showFighterSelect();

  return {
    update(dt) {
      if (state.phaseBannerTimer > 0) {
        state.phaseBannerTimer = Math.max(0, state.phaseBannerTimer - dt);
      }

      if (state.phase === 'select') {
        updateEffects(state.effects, dt);
        return;
      }

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        updateEffects(state.effects, dt * 0.4);
        return;
      }

      stepPhysics(state.physics, state.entities);
      updateArenaPacing(dt);
      updateParriedAndMagnetBalls(dt);
      updateNameplates(dt);
      checkNameplateHits();
      updateEvents(state, dt, state.simTimeSec);
      for (let i = 0; i < state.entities.length; i++) {
        updateEntityVisuals(state.entities[i], dt, state.simTimeSec);
      }
      if (state.phase === 'playing') {
        state.simTimeSec += dt;
      }
      updateEffects(state.effects, dt);
    },
    render(drawCtx) {
      renderScene(drawCtx, width, height, state, state.simTimeSec);
    },
    resize(nextW, nextH) {
      width = nextW;
      height = nextH;
      state.baseBox = computeBox(width, height);
      if (state.arenaPhase < 3) {
        state.box = { ...state.baseBox };
      }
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
