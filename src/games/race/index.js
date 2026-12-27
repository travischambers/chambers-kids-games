export const meta = {
  id: 'race',
  name: 'Custom Car Race',
  icon: '🏎️',
  blurb: 'Customize your car and hold the gas to blast around a figure-8 track!',
  accent: '#ff4fa3',
  authors: ['Rocky'],
  order: 5,
};

const CAR_COLORS = [
  { name: 'Pink', body: '#ff4fa3', accent: '#ffc4e1', dark: '#9e1359' },
  { name: 'Blue', body: '#38bdf8', accent: '#e0f2fe', dark: '#0369a1' },
  { name: 'Red', body: '#ef4444', accent: '#fee2e2', dark: '#991b1b' },
  { name: 'Green', body: '#22c55e', accent: '#dcfce7', dark: '#166534' },
  { name: 'Gold', body: '#facc15', accent: '#fef9c3', dark: '#854d0e' },
  { name: 'Purple', body: '#a855f7', accent: '#f3e8ff', dark: '#581c87' },
  { name: 'Orange', body: '#fb923c', accent: '#ffedd5', dark: '#9a3412' },
  { name: 'Teal', body: '#14b8a6', accent: '#ccfbf1', dark: '#0f766e' },
  { name: 'Lime', body: '#a3e635', accent: '#ecfccb', dark: '#4d7c0f' },
  { name: 'Galaxy', body: '#4f46e5', accent: '#f472b6', dark: '#1e1b4b' },
  { name: 'Lava', body: '#dc2626', accent: '#facc15', dark: '#450a0a' },
  { name: 'White', body: '#f8fafc', accent: '#cbd5e1', dark: '#475569' },
];

const CAR_BODIES = [
  { id: 'racer', label: 'Racer' },
  { id: 'monster', label: 'Monster' },
  { id: 'formula', label: 'F1' },
  { id: 'truck', label: 'Truck' },
  { id: 'wedge', label: 'Rocket' },
];

const CAR_WHEELS = [
  { id: 'normal', label: 'Normal', r: 10 },
  { id: 'big', label: 'Big', r: 13 },
  { id: 'giant', label: 'Giant', r: 16 },
];

const CAR_SPOILERS = [
  { id: 'none', label: 'No Wing' },
  { id: 'wing', label: 'Wing' },
  { id: 'double', label: 'Jet Wing' },
];

const CAR_BOOSTS = [
  { id: 'fire', label: 'Fire', colors: ['#fde047', '#fb923c', '#ef4444'] },
  { id: 'rainbow', label: 'Rainbow', colors: ['#ff4fa3', '#facc15', '#38bdf8', '#22c55e', '#a855f7'] },
  { id: 'neon', label: 'Neon', colors: ['#38bdf8', '#818cf8', '#e0f2fe'] },
  { id: 'smoke', label: 'Smoke', colors: ['#e2e8f0', '#cbd5e1', '#94a3b8'] },
];

const MAX_PARTICLES = 100;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function playBeep(audio, f1, f2, dur = 0.14, vol = 0.1) {
  if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audio.compressor);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  } catch {
    // Ignore audio glitches
  }
}

export function mount(ctx) {
  let width = ctx.width || 800;
  let height = ctx.height || 600;
  const audio = ctx.audio;

  const keys = new Set();
  let pointerGas = false;
  let particles = [];
  let popTexts = [];
  let time = 0;

  const car = {
    t: 0, // Position along the Figure-8 (0..2*PI)
    speed: 0.5, // Angular speed in rad/s
    laps: 0,
    wheelSpin: 0,
    colorIdx: 0,
    bodyIdx: 0,
    wheelIdx: 1,
    spoilerIdx: 1,
    boostIdx: 0,
  };

  const car2 = {
    t: 0,
    speed: 0.5,
    laps: 0,
    wheelSpin: 0,
  };

  const TOTAL_LAPS = 5;
  let winTimer = 0;
  let winnerText = '';

  const rivals = [
    { t: 0, speed: 1.15, colorIdx: 4, lane: -48, wheelSpin: 0, laps: 0, label: 'GOLD BOT' },
    { t: 0, speed: 1.32, colorIdx: 3, lane: -32, wheelSpin: 0, laps: 0, label: 'GREEN BOT' },
    { t: 0, speed: 1.48, colorIdx: 5, lane: 16, wheelSpin: 0, laps: 0, label: 'PURPLE BOT' },
    { t: 0, speed: 1.24, colorIdx: 6, lane: 32, wheelSpin: 0, laps: 0, label: 'ORANGE BOT' },
    { t: 0, speed: 1.58, colorIdx: 7, lane: 48, wheelSpin: 0, laps: 0, label: 'TEAL BOT' },
  ];

  // 5 glowing Turbo Boost pads around the Figure-8!
  const boostTs = [0.6, 1.85, 3.1, 4.35, 5.55];

  function getButtons() {
    const labels = [
      { key: 'color', text: `🎨 ${CAR_COLORS[car.colorIdx].name}` },
      { key: 'body', text: `🚗 ${CAR_BODIES[car.bodyIdx].label}` },
      { key: 'wheels', text: `🛞 ${CAR_WHEELS[car.wheelIdx].label}` },
      { key: 'wing', text: `🪽 ${CAR_SPOILERS[car.spoilerIdx].label}` },
      { key: 'boost', text: `🔥 ${CAR_BOOSTS[car.boostIdx].label}` },
    ];
    const bw = Math.min(122, (width - 60) / labels.length - 8);
    const total = labels.length * (bw + 8) - 8;
    const startX = (width - total) / 2;
    return labels.map((l, idx) => ({
      ...l,
      x: startX + idx * (bw + 8),
      y: 14,
      w: bw,
      h: 34,
    }));
  }

  // HUGE Figure-8 parametric curve filling the whole screen!
  function fig8(t, laneOffset = 0) {
    const cx = width * 0.5;
    const cy = height * 0.54;
    const rx = Math.min(width * 0.47, 720) + laneOffset;
    const ry = Math.min(height * 0.41, 360) + laneOffset * 0.6;
    return {
      x: cx + Math.sin(t) * rx,
      y: cy + Math.sin(t * 2) * ry,
    };
  }

  function fig8Tangent(t, laneOffset = 0) {
    const a = fig8(t - 0.01, laneOffset);
    const b = fig8(t + 0.01, laneOffset);
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  function spawnBurst(x, y, colors, count = 8) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(50, 180);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: rand(4, 9),
        color: colors[i % colors.length],
        life: 0,
        maxLife: rand(0.28, 0.58),
      });
    }
  }

  function reset() {
    car.t = 0;
    car.speed = 0.25;
    car.laps = 0;
    car2.t = 0;
    car2.speed = 0.25;
    car2.laps = 0;
    for (const rv of rivals) {
      rv.t = 0;
      rv.laps = 0;
    }
    winTimer = 0;
    winnerText = '';
    particles = [];
    popTexts = [];
    pointerGas = false;
  }

  function onPointerDown(e) {
    audio?.unlock?.();
    const rect = ctx.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const btn of getButtons()) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        if (btn.key === 'color') car.colorIdx = (car.colorIdx + 1) % CAR_COLORS.length;
        if (btn.key === 'body') car.bodyIdx = (car.bodyIdx + 1) % CAR_BODIES.length;
        if (btn.key === 'wheels') car.wheelIdx = (car.wheelIdx + 1) % CAR_WHEELS.length;
        if (btn.key === 'wing') car.spoilerIdx = (car.spoilerIdx + 1) % CAR_SPOILERS.length;
        if (btn.key === 'boost') car.boostIdx = (car.boostIdx + 1) % CAR_BOOSTS.length;
        const pos = fig8(car.t);
        spawnBurst(pos.x, pos.y, CAR_BOOSTS[car.boostIdx].colors, 12);
        playBeep(audio, 420, 680, 0.1);
        return;
      }
    }
    pointerGas = true;
  }

  function onPointerUp() {
    pointerGas = false;
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys.add(k);
    if (k === 'r') reset();
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  ctx.canvas.addEventListener('pointerdown', onPointerDown, { signal: ctx.signal });
  window.addEventListener('pointerup', onPointerUp, { signal: ctx.signal });
  window.addEventListener('keydown', onKeyDown, { signal: ctx.signal });
  window.addEventListener('keyup', onKeyUp, { signal: ctx.signal });

  function update(dt) {
    const step = Math.min(dt, 0.04);
    time += step;

    if (winTimer > 0) {
      winTimer -= step;
      if (winTimer <= 0) reset();
      return;
    }

    // P1 GAS (Space, W, D, or click/hold!) — smooth, controllable speed!
    const p1Gas = pointerGas || keys.has(' ') || keys.has('w') || keys.has('d');
    if (p1Gas) car.speed = Math.min(2.55, car.speed + 2.2 * step);
    else car.speed = Math.max(0.28, car.speed - 1.4 * step);

    // P2 GAS (Up Arrow, Right Arrow, or Enter!) — smooth, controllable speed!
    const p2Gas = keys.has('arrowup') || keys.has('arrowright') || keys.has('enter');
    if (p2Gas) car2.speed = Math.min(2.55, car2.speed + 2.2 * step);
    else car2.speed = Math.max(0.28, car2.speed - 1.4 * step);

    const prevT = car.t;
    car.t = (car.t + car.speed * step) % (Math.PI * 2);
    car.wheelSpin += car.speed * step * 12;

    const prevT2 = car2.t;
    car2.t = (car2.t + car2.speed * step) % (Math.PI * 2);
    car2.wheelSpin += car2.speed * step * 12;

    // 5 colorful AI rival cars zooming around the track!
    for (const rv of rivals) {
      const prevRv = rv.t;
      rv.t = (rv.t + rv.speed * step) % (Math.PI * 2);
      rv.wheelSpin += rv.speed * step * 12;
      if (rv.t < prevRv) {
        rv.laps += 1;
        if (rv.laps >= TOTAL_LAPS && winTimer <= 0) {
          winTimer = 2.8;
          winnerText = `🏆 ${rv.label} WINS! (5 LAPS)`;
          playBeep(audio, 440, 880, 0.3, 0.14);
        }
      }
    }

    // Turbo boost pads give a gentle burst of speed!
    for (const bt of boostTs) {
      if (Math.abs(car.t - bt) < 0.08 && p1Gas) car.speed = Math.min(3.0, car.speed + 0.18);
      if (Math.abs(car2.t - bt) < 0.08 && p2Gas) car2.speed = Math.min(3.0, car2.speed + 0.18);
    }

    // Lap complete (5-lap race!)
    if (car.t < prevT) {
      car.laps += 1;
      const pos = fig8(0, -16);
      spawnBurst(pos.x, pos.y, ['#facc15', '#38bdf8', '#4ade80'], 16);
      popTexts.push({ x: pos.x, y: pos.y - 42, text: `🏁 P1 LAP ${car.laps}/${TOTAL_LAPS}!`, life: 0, maxLife: 0.9 });
      playBeep(audio, 480, 960, 0.2, 0.13);
      if (car.laps >= TOTAL_LAPS && winTimer <= 0) {
        winTimer = 2.8;
        winnerText = '🏆 P1 WINS! (5 LAPS)';
        playBeep(audio, 520, 1040, 0.32, 0.16);
      }
    }
    if (car2.t < prevT2) {
      car2.laps += 1;
      const pos = fig8(0, 0);
      spawnBurst(pos.x, pos.y, ['#ef4444', '#facc15'], 16);
      popTexts.push({ x: pos.x, y: pos.y - 42, text: `🏁 P2 LAP ${car2.laps}/${TOTAL_LAPS}!`, life: 0, maxLife: 0.9 });
      playBeep(audio, 520, 1020, 0.2, 0.13);
      if (car2.laps >= TOTAL_LAPS && winTimer <= 0) {
        winTimer = 2.8;
        winnerText = '🏆 P2 WINS! (5 LAPS)';
        playBeep(audio, 520, 1040, 0.32, 0.16);
      }
    }

    // Boost trail particles!
    if (p1Gas && Math.random() < 0.85) {
      const pos = fig8(car.t, -14);
      const ang = fig8Tangent(car.t, -14);
      spawnBurst(pos.x - Math.cos(ang) * 32, pos.y - Math.sin(ang) * 32, CAR_BOOSTS[car.boostIdx].colors, 1);
    }
    if (p2Gas && Math.random() < 0.85) {
      const pos = fig8(car2.t, 14);
      const ang = fig8Tangent(car2.t, 14);
      spawnBurst(pos.x - Math.cos(ang) * 32, pos.y - Math.sin(ang) * 32, ['#fde047', '#ef4444'], 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life += step;
      if (pt.life >= pt.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * step;
      pt.y += pt.vy * step;
    }
    for (let i = popTexts.length - 1; i >= 0; i--) {
      const pt = popTexts[i];
      pt.life += step;
      pt.y -= 45 * step;
      if (pt.life >= pt.maxLife) popTexts.splice(i, 1);
    }
  }

  function drawCar(c, x, y, ang) {
    const col = CAR_COLORS[car.colorIdx];
    const body = CAR_BODIES[car.bodyIdx].id;
    const wheelR = CAR_WHEELS[car.wheelIdx].r;
    const spoiler = CAR_SPOILERS[car.spoilerIdx].id;

    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale(1.15, 1.15);

    // Rear wing
    if (spoiler !== 'none') {
      c.fillStyle = col.dark;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2;
      c.fillRect(-30, -24, 6, 16);
      c.fillStyle = col.accent;
      c.fillRect(-36, -26, 18, 6);
      c.strokeRect(-36, -26, 18, 6);
      if (spoiler === 'double') {
        c.fillRect(-34, -34, 16, 5);
        c.strokeRect(-34, -34, 16, 5);
      }
    }

    // Metallic shaded car body
    const bodyGrad = c.createLinearGradient(0, -18, 0, 10);
    bodyGrad.addColorStop(0, col.accent);
    bodyGrad.addColorStop(0.35, col.body);
    bodyGrad.addColorStop(1, col.dark);
    c.fillStyle = bodyGrad;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 2.6;
    c.beginPath();
    if (body === 'formula') c.roundRect(-30, -9, 64, 16, 6);
    else if (body === 'truck') c.roundRect(-30, -18, 60, 24, 6);
    else if (body === 'monster') c.roundRect(-28, -20, 56, 24, 9);
    else if (body === 'wedge') {
      c.moveTo(-30, 6);
      c.lineTo(-22, -16);
      c.lineTo(36, 6);
      c.closePath();
    } else c.roundRect(-28, -14, 58, 20, 9);
    c.fill();
    c.stroke();

    // Headlight
    c.fillStyle = '#fef08a';
    c.beginPath();
    c.ellipse(29, -3, 3.5, 2.5, 0, 0, Math.PI * 2);
    c.fill();

    // Driver helmet inside cockpit!
    c.fillStyle = 'rgba(15, 23, 42, 0.75)';
    c.beginPath();
    c.arc(2, -12, 11, Math.PI, 0);
    c.fill();
    c.fillStyle = '#f8fafc';
    c.strokeStyle = '#0f172a';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, -18, 5.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#38bdf8';
    c.fillRect(1, -20, 4.5, 3);

    // Wheels
    for (const wx of [-17, 17]) {
      c.save();
      c.translate(wx, 9);
      c.rotate(car.wheelSpin);
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(0, 0, wheelR, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#cbd5e1';
      c.beginPath();
      c.arc(0, 0, wheelR * 0.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    c.restore();
  }

  function render(c) {
    c.save();
    // Bright green racing infield
    const bg = c.createRadialGradient(width / 2, height / 2, 80, width / 2, height / 2, Math.max(width, height));
    bg.addColorStop(0, '#16a34a');
    bg.addColorStop(1, '#14532d');
    c.fillStyle = bg;
    c.fillRect(0, 0, width, height);

    // Draw the WIDE 7-lane Figure-8 track!
    const steps = 160;
    const roadW = Math.min(138, Math.max(98, Math.min(width, height) * 0.21));

    // Outer white/red rumble curb
    c.strokeStyle = '#ef4444';
    c.lineWidth = roadW + 14;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = fig8((i / steps) * Math.PI * 2);
      if (i === 0) c.moveTo(p.x, p.y);
      else c.lineTo(p.x, p.y);
    }
    c.closePath();
    c.stroke();

    // Asphalt surface
    c.strokeStyle = '#1e293b';
    c.lineWidth = roadW;
    c.stroke();

    // 6 lane divider lines = 7 distinct racing lanes!
    for (let ln = -2.5; ln <= 2.5; ln += 1) {
      const offset = (ln / 3.5) * (roadW * 0.48);
      c.save();
      c.strokeStyle = ln === 0.5 || ln === -0.5 ? '#facc15' : 'rgba(255,255,255,0.45)';
      c.lineWidth = 2;
      c.setLineDash([12, 12]);
      c.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = fig8((i / steps) * Math.PI * 2, offset);
        if (i === 0) c.moveTo(p.x, p.y);
        else c.lineTo(p.x, p.y);
      }
      c.closePath();
      c.stroke();
      c.restore();
    }

    // Start/Finish checkered line + overhead banner at t = 0
    const sf = fig8(0);
    c.save();
    c.translate(sf.x, sf.y);
    for (let r = -5; r <= 5; r++) {
      c.fillStyle = r % 2 === 0 ? '#ffffff' : '#0f172a';
      c.fillRect(-roadW / 2 + 4, r * 6, roadW / 2 - 4, 6);
      c.fillStyle = r % 2 !== 0 ? '#ffffff' : '#0f172a';
      c.fillRect(0, r * 6, roadW / 2 - 4, 6);
    }
    c.fillStyle = '#0f172a';
    c.fillRect(-56, -roadW * 0.62, 112, 22);
    c.fillStyle = '#fef08a';
    c.font = '900 11px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('START / FINISH', 0, -roadW * 0.62 + 11);
    c.restore();

    // Particles
    for (const pt of particles) {
      const a = 1 - pt.life / pt.maxLife;
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    // 5 Glowing Turbo Boost pads on the Figure-8!
    for (const bt of boostTs) {
      const bp = fig8(bt, 0);
      const ba = fig8Tangent(bt, 0);
      c.save();
      c.translate(bp.x, bp.y);
      c.rotate(ba);
      c.fillStyle = '#facc15';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2;
      c.fillRect(-18, -roadW * 0.42, 36, roadW * 0.84);
      c.strokeRect(-18, -roadW * 0.42, 36, roadW * 0.84);
      c.fillStyle = '#0f172a';
      c.font = 'bold 14px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('⚡⚡', 0, 0);
      c.restore();
    }

    // Draw 5 AI rival cars!
    const savedCol = car.colorIdx;
    for (const rv of rivals) {
      const rpos = fig8(rv.t, rv.lane);
      const rang = fig8Tangent(rv.t, rv.lane);
      car.colorIdx = rv.colorIdx;
      drawCar(c, rpos.x, rpos.y, rang);
    }

    // Draw P1 (your custom car!) & P2 (red rival car!) in their own center lanes!
    car.colorIdx = savedCol;
    const pos = fig8(car.t, -16);
    const ang = fig8Tangent(car.t, -16);
    drawCar(c, pos.x, pos.y, ang);

    const pos2 = fig8(car2.t, 0);
    const ang2 = fig8Tangent(car2.t, 0);
    car.colorIdx = 2; // Red P2 car!
    drawCar(c, pos2.x, pos2.y, ang2);
    car.colorIdx = savedCol;

    // Pop texts
    for (const pt of popTexts) {
      const a = 1 - pt.life / pt.maxLife;
      c.save();
      c.globalAlpha = Math.max(0, a);
      c.font = '900 28px system-ui, sans-serif';
      c.textAlign = 'center';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 6;
      c.strokeText(pt.text, pt.x, pt.y);
      c.fillStyle = '#facc15';
      c.fillText(pt.text, pt.x, pt.y);
      c.restore();
    }

    // Customizer buttons
    for (const btn of getButtons()) {
      c.fillStyle = 'rgba(15, 23, 42, 0.8)';
      c.strokeStyle = '#fef08a';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(btn.x, btn.y, btn.w, btn.h, 17);
      c.fill();
      c.stroke();
      c.fillStyle = '#ffffff';
      c.font = 'bold 13px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(btn.text, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    }

    // HUD pill & big HOLD GAS legend!
    const mph1 = Math.round(car.speed * 58);
    const mph2 = Math.round(car2.speed * 58);
    c.fillStyle = 'rgba(15, 23, 42, 0.82)';
    c.beginPath();
    c.roundRect(width / 2 - 210, 56, 420, 30, 15);
    c.fill();
    c.fillStyle = '#fef08a';
    c.font = 'bold 14px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(`P1: ${car.laps}/${TOTAL_LAPS} LAPS (${mph1} MPH)  •  P2: ${car2.laps}/${TOTAL_LAPS} LAPS (${mph2} MPH)`, width / 2, 71);

    if (winTimer > 0) {
      c.save();
      c.font = '900 44px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 8;
      c.strokeText(winnerText, width / 2, height * 0.34);
      c.fillStyle = '#facc15';
      c.fillText(winnerText, width / 2, height * 0.34);
      c.restore();
    }

    const gasOn = pointerGas || keys.has(' ') || keys.has('w') || keys.has('d');
    c.fillStyle = gasOn ? '#22c55e' : '#ef4444';
    c.strokeStyle = '#fef08a';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(width / 2 - 205, height - 62, 410, 44, 22);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '900 15px system-ui, sans-serif';
    c.fillText('P1: HOLD W/SPACE/CLICK  •  P2: HOLD UP/ENTER', width / 2, height - 40);

    c.restore();
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  return { update, render, resize, reset };
}
