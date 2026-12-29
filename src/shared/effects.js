const EFFECT_DEFAULTS = {
  pulseColor: 'rgba(255, 110, 185, 0.92)',
  maxPulses: 24,
  pulseDuration: 0.42,
  pulseMaxRadius: 72,
  wallFlashDuration: 0.28,
  wallFlashSpread: 90,
  maxParticles: 400,
};

/**
 * Visual effects manager: wall impact pulses, expanding rings, and future effects.
 */
export function createEffects() {
  return {
    pulses: [],
    wallFlashes: [],
    particles: [],
    popTexts: [],
    shake: 0,
  };
}

export function clearEffects(effects) {
  effects.pulses.length = 0;
  effects.wallFlashes.length = 0;
  effects.particles.length = 0;
  effects.popTexts.length = 0;
  effects.shake = 0;
}

/**
 * Spawn a subtle glowing pulse ring and illuminated wall segment on impact.
 */
export function spawnImpactPulse(effects, x, y, wallSide, intensity = 1, color = EFFECT_DEFAULTS.pulseColor) {
  const clamped = Math.max(0.35, Math.min(1.5, intensity));

  effects.pulses.push({
    x,
    y,
    age: 0,
    duration: EFFECT_DEFAULTS.pulseDuration,
    maxRadius: EFFECT_DEFAULTS.pulseMaxRadius * (0.7 + clamped * 0.45),
    intensity: clamped,
    color,
  });

  if (effects.pulses.length > EFFECT_DEFAULTS.maxPulses) {
    effects.pulses.shift();
  }

  if (wallSide === 'top' || wallSide === 'bottom' || wallSide === 'left' || wallSide === 'right') {
    effects.wallFlashes.push({
      x,
      y,
      side: wallSide,
      age: 0,
      duration: EFFECT_DEFAULTS.wallFlashDuration,
      spread: EFFECT_DEFAULTS.wallFlashSpread * (0.75 + clamped * 0.45),
      intensity: clamped,
      color,
    });

    if (effects.wallFlashes.length > EFFECT_DEFAULTS.maxPulses) {
      effects.wallFlashes.shift();
    }
  }
}

export function spawnBurst(effects, x, y, color = '#ff4fa3', count = 18) {
  for (let i = 0; i < count; i++) {
    if (effects.particles.length >= EFFECT_DEFAULTS.maxParticles) {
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

const POP_WORDS = ['BOOM!', 'KABOOM!', 'POW!', 'SPLAT!', 'BLAM!'];

export function spawnExplosion(effects, x, y, color = '#ff4fa3') {
  effects.shake = Math.min(26, effects.shake + 18);

  // Big expanding shockwave rings
  for (let i = 0; i < 3; i++) {
    effects.pulses.push({
      x,
      y,
      age: -i * 0.055,
      duration: 0.55 + i * 0.12,
      maxRadius: 150 + i * 55,
      intensity: 1.5,
      color: i === 0 ? '#fff2a8' : color,
    });
  }

  // Crazy colorful spark & confetti burst
  const palette = [color, '#ff4fa3', '#ffd166', '#ff6b35', '#ffffff'];
  const count = 48;
  for (let i = 0; i < count; i++) {
    if (effects.particles.length >= EFFECT_DEFAULTS.maxParticles) {
      effects.particles.shift();
    }
    const angle = Math.random() * Math.PI * 2;
    const speed = 110 + Math.random() * 440;
    const isChunk = i % 3 === 0;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      drag: isChunk ? 0.965 : 0.94,
      radius: isChunk ? 5 + Math.random() * 7 : 3 + Math.random() * 4.5,
      age: 0,
      duration: 0.65 + Math.random() * 0.5,
      color: palette[i % palette.length],
      shape: isChunk ? 'rect' : 'circle',
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 14,
    });
  }

  // Comic pop text
  const word = POP_WORDS[Math.floor(Math.random() * POP_WORDS.length)];
  effects.popTexts.push({
    x,
    y,
    text: word,
    color,
    age: 0,
    duration: 0.95,
  });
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
    if (pt.drag) {
      pt.vx *= pt.drag;
      pt.vy *= pt.drag;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.vRot) {
      pt.rotation = (pt.rotation || 0) + pt.vRot * dt;
    }
    if (pt.age >= pt.duration) {
      effects.particles.splice(i, 1);
    }
  }

  for (let i = effects.popTexts.length - 1; i >= 0; i--) {
    const txt = effects.popTexts[i];
    txt.age += dt;
    txt.y -= 36 * dt;
    if (txt.age >= txt.duration) {
      effects.popTexts.splice(i, 1);
    }
  }

  if (effects.shake > 0) {
    effects.shake = Math.max(0, effects.shake - dt * 36);
  }
}
