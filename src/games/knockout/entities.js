import Matter from 'matter-js';
import { CONFIG } from '../../shared/config.js';

let nextEntityId = 1;

/**
 * Compute a responsive ball radius that looks generous on both
 * half-screen and fullscreen windows.
 */
export function computeBallRadius(box) {
  const minDim = Math.min(box.width, box.height);
  const scaled = Math.round(minDim * 0.055);
  return Math.max(CONFIG.ball.minRadius, Math.min(CONFIG.ball.maxRadius, scaled));
}

/**
 * Create the primary red ball entity (Matter.js body + custom visual metadata).
 */
export function createBall(x, y, radius, options = {}) {
  const speed = options.speed ?? CONFIG.ball.initialSpeed;
  const angleRad = ((options.angleDeg ?? CONFIG.ball.initialAngleDeg) * Math.PI) / 180;
  const vx = Math.cos(angleRad) * speed;
  const vy = Math.sin(angleRad) * speed;

  // Matter.js uses px per 16.6667ms tick for velocity when running with fixedDt = 1000/60
  const tickScale = CONFIG.physics.fixedDt / 1000;

  const body = Matter.Bodies.circle(x, y, radius, {
    label: 'ball',
    restitution: CONFIG.ball.restitution,
    friction: CONFIG.ball.friction,
    frictionStatic: CONFIG.ball.frictionStatic,
    frictionAir: CONFIG.ball.frictionAir,
    inertia: CONFIG.ball.inertia,
    slop: 0,
  });

  Matter.Body.setVelocity(body, {
    x: vx * tickScale,
    y: vy * tickScale,
  });

  const entity = {
    id: nextEntityId++,
    type: 'ball',
    ownerId: options.ownerId ?? null,
    role: options.role ?? 'normal',
    move: options.move ?? null, // 'zigzag' | 'curve' | 'hop' | 'wave' | 'turbo'
    moveTimer: Math.random() * 1.4,
    label: options.label ?? '',
    labelFont: options.labelFont ?? null,
    body,
    radius,
    targetSpeed: speed,
    colors: {
      core: options.core ?? CONFIG.colors.ballCore,
      highlight: options.highlight ?? CONFIG.colors.ballHighlight,
      mid: options.mid ?? '#d91f7a',
      shadow: options.shadow ?? CONFIG.colors.ballShadow,
      rim: options.rim ?? CONFIG.colors.ballRim,
      glow: options.glow ?? CONFIG.colors.ballGlow,
      trailRgb: options.trailRgb ?? CONFIG.colors.trailRgb,
    },
    trail: [],
    isGrabbed: false,
    pulseScale: 0, // Subtle squash/pulse feedback on wall hit
    lastImpactAngle: 0,
  };

  body.plugin = { entity };
  return entity;
}

/**
 * Record motion trail points and decay per-entity visual animations.
 */
export function updateEntityVisuals(entity, dt, nowSec) {
  if (entity.pulseScale > 0) {
    entity.pulseScale = Math.max(0, entity.pulseScale - dt * 5.2);
  }

  if (!CONFIG.trail.enabled || entity.type !== 'ball') {
    entity.trail.length = 0;
    return;
  }

  const pos = entity.body.position;
  const trail = entity.trail;

  if (trail.length === 0) {
    trail.push({ x: pos.x, y: pos.y, t: nowSec });
  } else {
    const last = trail[trail.length - 1];
    const dist = Math.hypot(pos.x - last.x, pos.y - last.y);
    if (dist >= CONFIG.trail.sampleDistance) {
      trail.push({ x: pos.x, y: pos.y, t: nowSec });
      if (trail.length > CONFIG.trail.maxPoints) {
        trail.shift();
      }
    }
  }

  const maxAge = CONFIG.trail.fadeDuration;
  while (trail.length > 0 && nowSec - trail[0].t > maxAge) {
    trail.shift();
  }
}
