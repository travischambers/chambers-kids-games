/**
 * Central configuration for Chambers Physics Lab.
 * Keep frequently changed parameters here for fast live iteration.
 */
export const CONFIG = {
  // Visual palette (science museum exhibit aesthetic)
  colors: {
    bgOuter: '#060c18',
    bgCenter: '#0d1a33',
    boxFill: 'rgba(11, 23, 46, 0.72)',
    gridMinor: 'rgba(115, 165, 235, 0.065)',
    gridMajor: 'rgba(115, 165, 235, 0.14)',
    wallCore: 'rgba(155, 205, 255, 0.72)',
    wallGlow: 'rgba(90, 175, 255, 0.38)',
    wallCorner: 'rgba(205, 232, 255, 0.85)',
    ballCore: '#ff4fa3',
    ballHighlight: '#ffc4e1',
    ballShadow: '#9e1359',
    ballRim: 'rgba(255, 170, 215, 0.55)',
    ballGlow: 'rgba(255, 79, 163, 0.48)',
    pulseColor: 'rgba(255, 110, 185, 0.92)',
    trailRgb: '255, 92, 170',
  },

  // Player nameplates scattered anywhere inside the grid
  nameplates: [
    {
      id: 'rocky',
      name: 'Rocky',
      color: '#00b4d8',
      bg: '#087f9b',
      textColor: '#f0fdff',
      ball: { label: 'R', move: 'zigzag', highlight: '#b8f4ff', mid: '#0081a7', shadow: '#023e58', trailRgb: '0, 180, 216', glow: 'rgba(0, 180, 216, 0.5)', angleDeg: 28 },
    },
    {
      id: 'ava',
      name: 'Ava',
      color: '#ff4fa3',
      bg: '#d92682',
      textColor: '#fff5fa',
      font: 'italic 700 28px "Snell Roundhand", "Apple Chancery", "Brush Script MT", cursive',
      ball: { label: 'A', labelFont: 'italic 700 24px "Snell Roundhand", "Apple Chancery", "Brush Script MT", cursive', move: 'curve', highlight: '#ffc4e1', mid: '#d91f7a', shadow: '#9e1359', trailRgb: '255, 79, 163', glow: 'rgba(255, 79, 163, 0.5)', angleDeg: 148 },
    },
    {
      id: 'archie',
      name: 'Archie',
      color: '#ffd166',
      bg: '#d98a00',
      textColor: '#fffdf2',
      ball: { label: '★', move: 'hop', highlight: '#fff6c2', mid: '#e09f00', shadow: '#8c5a00', trailRgb: '255, 209, 102', glow: 'rgba(255, 209, 102, 0.55)', angleDeg: -38 },
    },
    {
      id: 'stella',
      name: 'Stella',
      color: '#34d399',
      bg: '#0d8f62',
      textColor: '#f2fff9',
      ball: { label: 'S', move: 'wave', highlight: '#c2ffe4', mid: '#059669', shadow: '#064e3b', trailRgb: '52, 211, 153', glow: 'rgba(52, 211, 153, 0.5)', angleDeg: -135 },
    },
    {
      id: 'caroline',
      name: 'Caroline',
      color: '#fb923c',
      bg: '#d95d16',
      textColor: '#fff8f2',
      ball: { label: 'C', move: 'turbo', highlight: '#ffe0c2', mid: '#ea580c', shadow: '#7c2d12', trailRgb: '251, 146, 60', glow: 'rgba(251, 146, 60, 0.5)', angleDeg: 78 },
    },
  ],

  // Layout & enclosure geometry
  box: {
    paddingTop: 42,
    paddingRight: 24,
    paddingBottom: 24,
    paddingLeft: 24,
    wallThickness: 48, // Hidden physics wall thickness (prevents tunneling)
    gridMinorStep: 32,
    gridMajorEvery: 4,
    cornerLength: 16,
  },

  // Physics simulation parameters
  physics: {
    gravityX: 0,
    gravityY: 0,
    fixedDt: 1000 / 60,
    maxSubSteps: 4,
    positionIterations: 8,
    velocityIterations: 6,
    maintainSpeed: true,
    minSpeed: 180, // px/s
    maxSpeed: 1350, // px/s
    wallSpeedupPerHit: 32, // px/s added each time the ball hits a wall
  },

  // Initial red ball
  ball: {
    baseRadius: 34, // Easily visible from several feet away
    minRadius: 22,
    maxRadius: 44,
    initialSpeed: 410, // px/s — energetic but easy to follow
    initialAngleDeg: 34, // Diagonal launch
    restitution: 1,
    friction: 0,
    frictionStatic: 0,
    frictionAir: 0,
    inertia: Infinity,
  },

  // Motion trail
  trail: {
    enabled: true,
    maxPoints: 26,
    sampleDistance: 4,
    fadeDuration: 0.45, // seconds
  },

  // Impact pulses
  effects: {
    maxPulses: 24,
    pulseDuration: 0.42, // seconds
    pulseMaxRadius: 72,
    wallFlashDuration: 0.28, // seconds
    wallFlashSpread: 90,
  },

  // Synthesized audio
  audio: {
    enabled: true,
    masterVolume: 0.42,
    minBounceIntervalMs: 35,
    baseFrequency: 240,
    maxFrequency: 460,
  },

  // Drag & throw interaction
  input: {
    grabPadding: 18, // Extra hit margin for comfortable touch/mouse grabbing
    velocitySampleCount: 6,
    velocitySampleMaxAgeMs: 110,
    throwMultiplier: 1.0,
    minThrowSpeed: 90,
  },

  // Safety limits to keep 60 FPS smooth
  limits: {
    maxEntities: 300,
    maxParticles: 400,
  },
};
