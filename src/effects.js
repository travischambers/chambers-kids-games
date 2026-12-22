import { CONFIG } from './config.js';

/**
 * Visual effects manager: wall impact pulses, expanding rings, and future effects.
 */
export function createEffects() {
  return {
    pulses: [],
    wallFlashes: [],
    particles: [],
    shake: 0,
  };
}

export function clearEffects(effects) {
  effects.pulses.length = 0;
  effects.wallFlashes.length = 0;
  effects.particles.length = 0;
  effects.shake = 0;
}

/**
 * Spawn a subtle glowing pulse ring and illuminated wall segment on impact.
 */
export function spawnImpactPulse(effects, x, y, wallSide, intensity = 1, color = CONFIG.colors.pulseColor) {
  const clamped = Math.max(0.35, Math.min(1.5, intensity));

  effects.pulses.push({
    x,
    y,
    age: 0,
    duration: CONFIG.effects.pulseDuration,
    maxRadius: CONFIG.effects.pulseMaxRadius * (0.7 + clamped * 0.45),
    intensity: clamped,
    color,
  });

  if (effects.pulses.length > CONFIG.effects.maxPulses) {
    effects.pulses.shift();
  }

  if (wallSide === 'top' || wallSide === 'bottom' || wallSide === 'left' || wallSide === 'right') {
    effects.wallFlashes.push({
      x,
      y,
      side: wallSide,
      age: 0,
      duration: CONFIG.effects.wallFlashDuration,
      spread: CONFIG.effects.wallFlashSpread * (0.75 + clamped * 0.45),
      intensity: clamped,
      color,
    });

    if (effects.wallFlashes.length > CONFIG.effects.maxPulses) {
      effects.wallFlashes.shift();
    }
  }
}

export function spawnBurst(effects, x, y, color = '#ff4fa3', count = 18) {
  for (let i = 0; i < count; i++) {
    if (effects.particles.length >= CONFIG.limits.maxParticles) {
      effects.particles.shift();
    }
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = 90 + Math.random() * 220;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 3 + Math.random() * 4.5,
      age: 0,
      duration: 0.45 + Math.random() * 0.3,
      color,
    });
  }
}

export function updateEffects(effects, dt) {
  for (let i = effects.pulses.length - 1; i >= 0; i--) {
    const p = effects.pulses[i];
    p.age += dt;
    if (p.age >= p.duration) {
      effects.pulses.splice(i, 1);
    }
  }

  for (let i = effects.wallFlashes.length - 1; i >= 0; i--) {
    const f = effects.wallFlashes[i];
    f.age += dt;
    if (f.age >= f.duration) {
      effects.wallFlashes.splice(i, 1);
    }
  }

  for (let i = effects.particles.length - 1; i >= 0; i--) {
    const pt = effects.particles[i];
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.age >= pt.duration) {
      effects.particles.splice(i, 1);
    }
  }

  if (effects.shake > 0) {
    effects.shake = Math.max(0, effects.shake - dt * 28);
  }
}
