import Matter from 'matter-js';
import { CONFIG } from './config.js';
import { audio } from '../../shared/audio.js';
import { spawnBurst } from '../../shared/effects.js';

/**
 * Keyboard, mouse, and touch input for both Arena Mode (skill-based Parry & Dash)
 * and Classic Sandbox Mode (grab/throw balls, drag nameplates, shockwave).
 */
export function setupInput(canvas, state, signal) {
  let activePointerId = null;
  let grabbedEntity = null;
  let grabbedNameplate = null;
  let grabOffsetX = 0;
  let grabOffsetY = 0;
  let lastShockwaveMs = 0;
  const samples = [];
  const keys = new Set();

  function hitRect(rect, x, y) {
    return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function onKeyDown(event) {
    const k = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      event.preventDefault();
    }

    const wasDown = keys.has(k);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      keys.add(k);
    }

    if (wasDown) return;

    // Fighter select hotkeys 1-5 or Enter
    if (state.phase === 'select') {
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < CONFIG.nameplates.length) {
        audio.unlock();
        state.actions.startMatch(CONFIG.nameplates[idx].id);
        return;
      }
      if (k === 'enter') {
        audio.unlock();
        state.actions.startMatch(state.controlledId);
        return;
      }
      return;
    }

    // Finish screen quick rematch
    if (state.phase === 'finished') {
      if (k === 'enter') {
        audio.unlock();
        state.actions.startMatch(state.controlledId);
      }
      return;
    }

    // Arena skill hotkeys (avoid Space since Arcade shell binds Space to Pause)
    if (state.playMode === 'arena' && state.phase === 'playing') {
      if (k === 'e' || k === 'f') {
        state.actions.triggerParry();
      } else if (k === 'shift') {
        state.actions.triggerDash();
      }
    }
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  const opts = signal ? { signal } : undefined;
  window.addEventListener('keydown', onKeyDown, opts);
  window.addEventListener('keyup', onKeyUp, opts);
  state.keys = keys;

  function findNameplateAt(x, y) {
    if (!state.nameplates) return null;
    for (let i = state.nameplates.length - 1; i >= 0; i--) {
      const np = state.nameplates[i];
      if (np.out) continue;
      const r = np.rect;
      if (x >= r.x - 6 && x <= r.x + r.w + 6 && y >= r.y - 6 && y <= r.y + r.h + 6) {
        return np;
      }
    }
    return null;
  }

  function triggerShockwave(x, y) {
    const nowMs = performance.now();
    if (nowMs - lastShockwaveMs < 140) return;
    lastShockwaveMs = nowMs;

    const box = state.box;
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) return;

    const blastRadius = 210;
    const tickScale = CONFIG.physics.fixedDt / 1000;

    state.effects.pulses.push({
      x,
      y,
      age: 0,
      duration: 0.36,
      maxRadius: blastRadius,
      intensity: 1.3,
      color: '#7dd3fc',
    });
    state.effects.pulses.push({
      x,
      y,
      age: -0.04,
      duration: 0.3,
      maxRadius: blastRadius * 0.65,
      intensity: 1.0,
      color: '#ffffff',
    });
    spawnBurst(state.effects, x, y, '#7dd3fc', 10);
    audio.playShockwave();

    for (let i = 0; i < state.entities.length; i++) {
      const entity = state.entities[i];
      if (entity.type !== 'ball' || entity.isGrabbed) continue;
      const pos = entity.body.position;
      const dx = pos.x - x;
      const dy = pos.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > blastRadius) continue;

      const falloff = 1 - dist / blastRadius;
      const nx = dist > 0.001 ? dx / dist : (Math.random() - 0.5);
      const ny = dist > 0.001 ? dy / dist : (Math.random() - 0.5);
      const speed = Math.max(
        CONFIG.physics.minSpeed,
        Math.min(CONFIG.physics.maxSpeed, (entity.targetSpeed || CONFIG.ball.initialSpeed) + 120 * falloff)
      );

      const curVx = entity.body.velocity.x / tickScale;
      const curVy = entity.body.velocity.y / tickScale;
      const kick = 520 * (0.45 + 0.55 * falloff);
      let nvx = curVx * 0.4 + nx * kick;
      let nvy = curVy * 0.4 + ny * kick;
      const nSpeed = Math.hypot(nvx, nvy) || 1;
      nvx = (nvx / nSpeed) * speed;
      nvy = (nvy / nSpeed) * speed;

      entity.targetSpeed = speed;
      Matter.Body.setVelocity(entity.body, {
        x: nvx * tickScale,
        y: nvy * tickScale,
      });
      entity.pulseScale = 0.75;
    }
  }

  function getPointerPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function findEntityAt(x, y) {
    const pad = CONFIG.input.grabPadding;
    for (let i = state.entities.length - 1; i >= 0; i--) {
      const entity = state.entities[i];
      const pos = entity.body.position;
      const dist = Math.hypot(x - pos.x, y - pos.y);
      if (dist <= entity.radius + pad) {
        return entity;
      }
    }
    return null;
  }

  function clampInsideBox(x, y, radius) {
    const box = state.box;
    return {
      x: Math.max(box.left + radius, Math.min(box.right - radius, x)),
      y: Math.max(box.top + radius, Math.min(box.bottom - radius, y)),
    };
  }

  function recordSample(x, y, t) {
    samples.push({ x, y, t });
    if (samples.length > CONFIG.input.velocitySampleCount) {
      samples.shift();
    }
  }

  function computeThrowVelocity() {
    const now = performance.now();
    const maxAge = CONFIG.input.velocitySampleMaxAgeMs;
    const recent = samples.filter((s) => now - s.t <= maxAge);
    if (recent.length < 2) return { vx: 0, vy: 0, speed: 0 };
    const first = recent[0];
    const last = recent[recent.length - 1];
    const dtSec = (last.t - first.t) / 1000;
    if (dtSec < 0.006) return { vx: 0, vy: 0, speed: 0 };
    const vx = ((last.x - first.x) / dtSec) * CONFIG.input.throwMultiplier;
    const vy = ((last.y - first.y) / dtSec) * CONFIG.input.throwMultiplier;
    return { vx, vy, speed: Math.hypot(vx, vy) };
  }

  function onContextMenu(event) {
    if (state.playMode === 'arena' && state.phase === 'playing') {
      event.preventDefault();
    }
  }

  function onPointerDown(event) {
    audio.unlock();
    const pt = getPointerPos(event);

    // Top-center Mode toggle pill works in all phases
    if (hitRect(state.ui.modeBtn, pt.x, pt.y)) {
      event.preventDefault();
      state.actions.togglePlayMode();
      return;
    }

    // Fighter Select screen
    if (state.phase === 'select') {
      for (const card of state.ui.selectCards || []) {
        if (hitRect(card.rect, pt.x, pt.y)) {
          event.preventDefault();
          state.actions.startMatch(card.id);
          return;
        }
      }
      return;
    }

    // Finish overlay buttons
    if (state.phase === 'finished') {
      if (hitRect(state.ui.rematchBtn, pt.x, pt.y)) {
        event.preventDefault();
        state.actions.startMatch(state.controlledId);
        return;
      }
      if (hitRect(state.ui.fighterBtn, pt.x, pt.y)) {
        event.preventDefault();
        state.actions.showFighterSelect();
        return;
      }
      return;
    }

    // ARENA MODE controls
    if (state.playMode === 'arena') {
      if (event.button === 2) {
        event.preventDefault();
        state.actions.triggerDash(pt);
        return;
      }
      // Allow dragging YOUR OWN nameplate on touch/mouse
      const np = findNameplateAt(pt.x, pt.y);
      if (np && np.id === state.controlledId) {
        event.preventDefault();
        activePointerId = event.pointerId;
        grabbedNameplate = np;
        grabOffsetX = np.rect.x - pt.x;
        grabOffsetY = np.rect.y - pt.y;
        canvas.classList.add('is-dragging');
        canvas.setPointerCapture?.(event.pointerId);
        return;
      }
      // Clicking/tapping anywhere else triggers Parry!
      state.actions.triggerParry();
      return;
    }

    // CLASSIC SANDBOX MODE controls
    if (activePointerId !== null) return;

    const entity = findEntityAt(pt.x, pt.y);
    if (entity) {
      event.preventDefault();
      activePointerId = event.pointerId;
      grabbedEntity = entity;
      grabbedEntity.isGrabbed = true;
      grabOffsetX = entity.body.position.x - pt.x;
      grabOffsetY = entity.body.position.y - pt.y;
      Matter.Body.setVelocity(entity.body, { x: 0, y: 0 });
      samples.length = 0;
      recordSample(entity.body.position.x, entity.body.position.y, performance.now());
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(event.pointerId);
      return;
    }

    const np = findNameplateAt(pt.x, pt.y);
    if (np) {
      event.preventDefault();
      activePointerId = event.pointerId;
      grabbedNameplate = np;
      state.controlledId = np.id;
      grabOffsetX = np.rect.x - pt.x;
      grabOffsetY = np.rect.y - pt.y;
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(event.pointerId);
      return;
    }

    triggerShockwave(pt.x, pt.y);
  }

  function onPointerMove(event) {
    const pt = getPointerPos(event);

    if (grabbedEntity && event.pointerId === activePointerId) {
      event.preventDefault();
      const target = clampInsideBox(pt.x + grabOffsetX, pt.y + grabOffsetY, grabbedEntity.radius);
      Matter.Body.setPosition(grabbedEntity.body, target);
      Matter.Body.setVelocity(grabbedEntity.body, { x: 0, y: 0 });
      recordSample(target.x, target.y, performance.now());
      return;
    }

    if (grabbedNameplate && event.pointerId === activePointerId) {
      event.preventDefault();
      const r = grabbedNameplate.rect;
      const box = state.box;
      const nx = Math.max(box.left + 8, Math.min(box.right - r.w - 8, pt.x + grabOffsetX));
      const ny = Math.max(box.top + 8, Math.min(box.bottom - r.h - 8, pt.y + grabOffsetY));
      r.x = nx;
      r.y = ny;
      grabbedNameplate.relX = box.width > 0 ? (nx + r.w * 0.5 - box.left) / box.width : 0.5;
      grabbedNameplate.relY = box.height > 0 ? (ny + r.h * 0.5 - box.top) / box.height : 0.5;
      return;
    }

    const overUi =
      hitRect(state.ui.modeBtn, pt.x, pt.y) ||
      hitRect(state.ui.rematchBtn, pt.x, pt.y) ||
      hitRect(state.ui.fighterBtn, pt.x, pt.y) ||
      (state.phase === 'select' && (state.ui.selectCards || []).some((c) => hitRect(c.rect, pt.x, pt.y)));

    const hovered =
      overUi ||
      (state.playMode === 'sandbox' && (findEntityAt(pt.x, pt.y) || findNameplateAt(pt.x, pt.y)));
    canvas.classList.toggle('is-hovering', Boolean(hovered));
  }

  function releaseGrab(event) {
    if (grabbedNameplate && (!event || event.pointerId === activePointerId)) {
      grabbedNameplate = null;
      activePointerId = null;
      canvas.classList.remove('is-dragging');
      return;
    }
    if (!grabbedEntity || (event && event.pointerId !== activePointerId)) return;

    const entity = grabbedEntity;
    const tickScale = CONFIG.physics.fixedDt / 1000;
    const throwVel = computeThrowVelocity();

    let vx = throwVel.vx;
    let vy = throwVel.vy;
    let speed = throwVel.speed;

    if (speed < CONFIG.input.minThrowSpeed) {
      const fallbackSpeed = entity.targetSpeed || CONFIG.ball.initialSpeed;
      const angle = (Math.random() * 2 - 1) * Math.PI;
      vx = Math.cos(angle) * fallbackSpeed;
      vy = Math.sin(angle) * fallbackSpeed;
      speed = fallbackSpeed;
    } else {
      speed = Math.max(CONFIG.physics.minSpeed, Math.min(CONFIG.physics.maxSpeed, speed));
      const scale = speed / throwVel.speed;
      vx *= scale;
      vy *= scale;
    }

    entity.targetSpeed = speed;
    Matter.Body.setVelocity(entity.body, {
      x: vx * tickScale,
      y: vy * tickScale,
    });

    entity.isGrabbed = false;
    grabbedEntity = null;
    activePointerId = null;
    samples.length = 0;
    canvas.classList.remove('is-dragging');
  }

  canvas.addEventListener('pointerdown', onPointerDown, opts);
  canvas.addEventListener('pointermove', onPointerMove, opts);
  canvas.addEventListener('pointerup', releaseGrab, opts);
  canvas.addEventListener('pointercancel', releaseGrab, opts);
  canvas.addEventListener('lostpointercapture', releaseGrab, opts);
  canvas.addEventListener('contextmenu', onContextMenu, opts);

  return {
    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', releaseGrab);
      canvas.removeEventListener('pointercancel', releaseGrab);
      canvas.removeEventListener('lostpointercapture', releaseGrab);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
