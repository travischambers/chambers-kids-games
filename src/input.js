import Matter from 'matter-js';
import { CONFIG } from './config.js';
import { audio } from './audio.js';

/**
 * Mouse, touch, and trackpad drag-and-throw interaction using Pointer Events.
 */
export function setupInput(canvas, state) {
  let activePointerId = null;
  let grabbedEntity = null;
  let grabOffsetX = 0;
  let grabOffsetY = 0;
  const samples = [];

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
    if (recent.length < 2) {
      return { vx: 0, vy: 0, speed: 0 };
    }
    const first = recent[0];
    const last = recent[recent.length - 1];
    const dtSec = (last.t - first.t) / 1000;
    if (dtSec < 0.006) {
      return { vx: 0, vy: 0, speed: 0 };
    }
    const vx = ((last.x - first.x) / dtSec) * CONFIG.input.throwMultiplier;
    const vy = ((last.y - first.y) / dtSec) * CONFIG.input.throwMultiplier;
    return { vx, vy, speed: Math.hypot(vx, vy) };
  }

  function onPointerDown(event) {
    // Unlock synthesized Web Audio on the very first user gesture
    audio.unlock();

    if (activePointerId !== null) return;
    const pt = getPointerPos(event);
    const entity = findEntityAt(pt.x, pt.y);
    if (!entity) return;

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

    // Subtle grab cursor on hover
    const hovered = findEntityAt(pt.x, pt.y);
    canvas.classList.toggle('is-hovering', Boolean(hovered));
  }

  function releaseGrab(event) {
    if (!grabbedEntity || (event && event.pointerId !== activePointerId)) return;

    const entity = grabbedEntity;
    const tickScale = CONFIG.physics.fixedDt / 1000;
    const throwVel = computeThrowVelocity();

    let vx = throwVel.vx;
    let vy = throwVel.vy;
    let speed = throwVel.speed;

    // If simply clicked/dropped without throwing motion, gently resume diagonal motion
    if (speed < CONFIG.input.minThrowSpeed) {
      const fallbackSpeed = entity.targetSpeed || CONFIG.ball.initialSpeed;
      const angle = (Math.random() * 2 - 1) * Math.PI;
      vx = Math.cos(angle) * fallbackSpeed;
      vy = Math.sin(angle) * fallbackSpeed;
      speed = fallbackSpeed;
    } else {
      // Clamp to comfortable range and adopt as the ball's new persistent speed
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

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', releaseGrab);
  canvas.addEventListener('pointercancel', releaseGrab);
  canvas.addEventListener('lostpointercapture', releaseGrab);

  return {
    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', releaseGrab);
      canvas.removeEventListener('pointercancel', releaseGrab);
      canvas.removeEventListener('lostpointercapture', releaseGrab);
    },
  };
}
