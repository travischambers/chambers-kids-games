import Matter from 'matter-js';
import { CONFIG } from '../../shared/config.js';
import { spawnBurst } from '../../shared/effects.js';

/**
 * Rotate a 2D velocity vector by angleRad.
 */
function rotateVel(vx, vy, angleRad) {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return { x: vx * c - vy * s, y: vx * s + vy * c };
}

/**
 * Each player's ball performs its own signature move!
 */
export function updateEvents(state, dt, nowSec) {
  const tickScale = CONFIG.physics.fixedDt / 1000;

  for (let i = 0; i < state.entities.length; i++) {
    const entity = state.entities[i];
    if (entity.type !== 'ball' || entity.isGrabbed || !entity.move) continue;

    const body = entity.body;
    const vx = body.velocity.x;
    const vy = body.velocity.y;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.01) continue;

    entity.moveTimer = (entity.moveTimer || 0) + dt;

    if (entity.move === 'zigzag') {
      // Rocky: sharp snappy zigzag direction jukes
      if (entity.moveTimer >= 0.75) {
        entity.moveTimer = 0;
        const turn = (Math.random() < 0.5 ? -1 : 1) * (0.48 + Math.random() * 0.28);
        const nv = rotateVel(vx, vy, turn);
        Matter.Body.setVelocity(body, nv);
        entity.pulseScale = 0.45;
      }
    } else if (entity.move === 'curve') {
      // Ava: graceful swirling curve arcs
      const nv = rotateVel(vx, vy, 0.95 * dt);
      Matter.Body.setVelocity(body, nv);
    } else if (entity.move === 'hop') {
      // Archie: bouncy little speed-hop bursts with gold sparkles
      if (entity.moveTimer >= 1.3) {
        entity.moveTimer = 0;
        const nv = rotateVel(vx, vy, (Math.random() - 0.5) * 0.7);
        Matter.Body.setVelocity(body, { x: nv.x * 1.15, y: nv.y * 1.15 });
        entity.pulseScale = 0.9;
        spawnBurst(state.effects, body.position.x, body.position.y, entity.colors.core, 6);
      }
    } else if (entity.move === 'wave') {
      // Stella: smooth wavy sine-curve steering
      const steer = Math.sin(nowSec * 5.5) * 2.2 * dt;
      const nv = rotateVel(vx, vy, steer);
      Matter.Body.setVelocity(body, nv);
    } else if (entity.move === 'turbo') {
      // Caroline: sudden turbo dash bursts with orange sparks
      if (entity.moveTimer >= 1.6) {
        entity.moveTimer = 0;
        entity.targetSpeed = Math.min(CONFIG.physics.maxSpeed, (entity.targetSpeed || CONFIG.ball.initialSpeed) + 55);
        const boost = (entity.targetSpeed * tickScale) / speed;
        Matter.Body.setVelocity(body, { x: vx * boost, y: vy * boost });
        entity.pulseScale = 0.85;
        spawnBurst(state.effects, body.position.x, body.position.y, entity.colors.core, 8);
      }
    }
  }
}

export function resetEvents(/* state */) {
  // Handled per-entity on reset.
}
