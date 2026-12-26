import { audio } from '../../shared/audio.js';
import { spawnBurst } from '../../shared/effects.js';

export const CAR_COLORS = [
  { name: 'Pink', body: '#ff4fa3', accent: '#ffc4e1', dark: '#9e1359' },
  { name: 'Blue', body: '#38bdf8', accent: '#e0f2fe', dark: '#0369a1' },
  { name: 'Red', body: '#ef4444', accent: '#fee2e2', dark: '#991b1b' },
  { name: 'Green', body: '#22c55e', accent: '#dcfce7', dark: '#166534' },
  { name: 'Gold', body: '#facc15', accent: '#fef9c3', dark: '#854d0e' },
  { name: 'Purple', body: '#a855f7', accent: '#f3e8ff', dark: '#581c87' },
  { name: 'Orange', body: '#fb923c', accent: '#ffedd5', dark: '#9a3412' },
  { name: 'White', body: '#f8fafc', accent: '#cbd5e1', dark: '#475569' },
];

export const CAR_BODIES = [
  { id: 'racer', label: 'Racer' },
  { id: 'monster', label: 'Monster' },
  { id: 'formula', label: 'F1' },
  { id: 'truck', label: 'Truck' },
  { id: 'wedge', label: 'Rocket' },
];

export const CAR_WHEELS = [
  { id: 'normal', label: 'Normal', r: 1 },
  { id: 'big', label: 'Big', r: 1.45 },
  { id: 'giant', label: 'Giant', r: 1.9 },
];

export const CAR_SPOILERS = [
  { id: 'none', label: 'No Wing' },
  { id: 'wing', label: 'Wing' },
  { id: 'double', label: 'Jet Wing' },
];

export const CAR_BOOSTS = [
  { id: 'fire', label: 'Fire', colors: ['#fde047', '#fb923c', '#ef4444'] },
  { id: 'rainbow', label: 'Rainbow', colors: ['#ff4fa3', '#facc15', '#38bdf8', '#22c55e', '#a855f7'] },
  { id: 'neon', label: 'Neon', colors: ['#38bdf8', '#818cf8', '#e0f2fe'] },
  { id: 'smoke', label: 'Smoke', colors: ['#e2e8f0', '#cbd5e1', '#94a3b8'] },
];

export const CAR_DECALS = [
  { id: 'stripe', label: 'Stripe' },
  { id: 'double', label: 'Twin' },
  { id: 'stars', label: 'Stars' },
  { id: 'none', label: 'Clean' },
];

/**
 * Top-down 2-player Custom Car Builder & Race Track mode.
 */
export function createRaceState(box) {
  const race = {
    track: computeTrack(box),
    cars: [],
    laps: [0, 0],
    keys: new Set(),
    lastSoundMs: 0,
    finishCooldown: [0, 0],
    prevX: [0, 0],
    editingCar: 0, // 0 = P1 (Arrows), 1 = P2 (WASD)
    buttons: [],
    boostPads: [],
  };
  resetRace(race, box);
  return race;
}

export function computeTrack(box) {
  const pad = Math.min(box.width, box.height) * 0.05;
  const outer = {
    x: box.left + pad,
    y: box.top + pad,
    w: box.width - pad * 2,
    h: box.height - pad * 2,
  };
  outer.cx = outer.x + outer.w * 0.5;
  outer.cy = outer.y + outer.h * 0.5;
  outer.r = Math.min(outer.w, outer.h) * 0.28;

  // Wide track lane for crazy custom cars & monster trucks
  const laneWidth = Math.max(92, Math.min(155, Math.min(outer.w, outer.h) * 0.23));
  const inner = {
    x: outer.x + laneWidth,
    y: outer.y + laneWidth,
    w: Math.max(220, outer.w - laneWidth * 2),
    h: Math.max(150, outer.h - laneWidth * 2),
  };
  inner.cx = inner.x + inner.w * 0.5;
  inner.cy = inner.y + inner.h * 0.5;
  inner.r = Math.max(22, outer.r - laneWidth * 0.6);

  const finishX = outer.cx;
  const finishY1 = inner.y + inner.h;
  const finishY2 = outer.y + outer.h;

  const boostPads = [
    { x: outer.cx, y: outer.y + laneWidth * 0.5, angle: Math.PI },
    { x: outer.x + laneWidth * 0.5, y: outer.cy, angle: Math.PI * 0.5 },
    { x: outer.x + outer.w - laneWidth * 0.5, y: outer.cy, angle: -Math.PI * 0.5 },
  ];

  return { outer, inner, laneWidth, finishX, finishY1, finishY2, boostPads };
}

function makeCar(id, colorIdx, bodyIdx, wheelIdx, spoilerIdx, boostIdx, decalIdx, x, y) {
  const c = CAR_COLORS[colorIdx % CAR_COLORS.length];
  return {
    id,
    name: id === 0 ? 'P1' : 'P2',
    colorIdx,
    bodyIdx,
    wheelIdx,
    spoilerIdx,
    boostIdx,
    decalIdx,
    color: c.body,
    accent: c.accent,
    dark: c.dark,
    x,
    y,
    angle: 0,
    speed: 0,
    boostTimer: 0,
    w: 48,
    h: 26,
    laps: 0,
  };
}

function syncCarColors(car) {
  const c = CAR_COLORS[car.colorIdx % CAR_COLORS.length];
  car.color = c.body;
  car.accent = c.accent;
  car.dark = c.dark;
  const body = CAR_BODIES[car.bodyIdx % CAR_BODIES.length].id;
  if (body === 'monster') {
    car.w = 54;
    car.h = 34;
  } else if (body === 'truck') {
    car.w = 56;
    car.h = 28;
  } else if (body === 'formula') {
    car.w = 54;
    car.h = 22;
  } else {
    car.w = 48;
    car.h = 26;
  }
}

export function resetRace(race, box) {
  race.track = computeTrack(box);
  race.boostPads = race.track.boostPads;
  const { finishX, finishY1, finishY2 } = race.track;
  const midY = (finishY1 + finishY2) * 0.5;
  const laneOffset = Math.min(28, (finishY2 - finishY1) * 0.25);

  const prev0 = race.cars[0];
  const prev1 = race.cars[1];

  race.cars = [
    makeCar(
      0,
      prev0?.colorIdx ?? 0,
      prev0?.bodyIdx ?? 0,
      prev0?.wheelIdx ?? 0,
      prev0?.spoilerIdx ?? 1,
      prev0?.boostIdx ?? 0,
      prev0?.decalIdx ?? 0,
      finishX - 36,
      midY - laneOffset
    ),
    makeCar(
      1,
      prev1?.colorIdx ?? 1,
      prev1?.bodyIdx ?? 1,
      prev1?.wheelIdx ?? 1,
      prev1?.spoilerIdx ?? 2,
      prev1?.boostIdx ?? 1,
      prev1?.decalIdx ?? 2,
      finishX - 36,
      midY + laneOffset
    ),
  ];
  syncCarColors(race.cars[0]);
  syncCarColors(race.cars[1]);
  race.prevX = [race.cars[0].x, race.cars[1].x];
  race.finishCooldown = [0, 0];
}

export function resizeRace(race, box) {
  const oldOuter = race.track.outer;
  const newTrack = computeTrack(box);
  race.track = newTrack;
  race.boostPads = newTrack.boostPads;

  for (const car of race.cars) {
    const rx = oldOuter.w > 0 ? (car.x - oldOuter.x) / oldOuter.w : 0.5;
    const ry = oldOuter.h > 0 ? (car.y - oldOuter.y) / oldOuter.h : 0.8;
    car.x = newTrack.outer.x + Math.max(0.05, Math.min(0.95, rx)) * newTrack.outer.w;
    car.y = newTrack.outer.y + Math.max(0.05, Math.min(0.95, ry)) * newTrack.outer.h;
  }
}

export function setupRaceInput(canvas, state) {
  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'race' || !state.race) return;
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const race = state.race;
    for (const btn of race.buttons) {
      if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
        btn.action();
        audio.playBounce(520, 0, 'wall');
        return;
      }
    }
  });
}

export function updateRace(race, effects, dt) {
  const { outer, inner, finishX, finishY1, finishY2 } = race.track;
  const keys = race.keys;

  const controls = [
    {
      up: keys.has('arrowup'),
      down: keys.has('arrowdown'),
      left: keys.has('arrowleft'),
      right: keys.has('arrowright'),
      boost: keys.has('shift') || keys.has('enter'),
    },
    {
      up: keys.has('w'),
      down: keys.has('s'),
      left: keys.has('a'),
      right: keys.has('d'),
      boost: keys.has('q') || keys.has('e'),
    },
  ];

  for (let i = 0; i < race.cars.length; i++) {
    const car = race.cars[i];
    const ctrl = controls[i];
    const bodyId = CAR_BODIES[car.bodyIdx % CAR_BODIES.length].id;
    const boostCfg = CAR_BOOSTS[car.boostIdx % CAR_BOOSTS.length];

    race.prevX[i] = car.x;
    if (race.finishCooldown[i] > 0) race.finishCooldown[i] -= dt;
    if (car.boostTimer > 0) car.boostTimer -= dt;

    // Turbo boost pads on track
    for (const pad of race.boostPads) {
      if (Math.hypot(car.x - pad.x, car.y - pad.y) < 34) {
        if (car.boostTimer < 0.25) {
          audio.playShockwave?.();
          spawnBurst(effects, car.x, car.y, '#facc15', 10);
        }
        car.boostTimer = 0.75;
      }
    }

    const isBoosting = ctrl.boost || car.boostTimer > 0;
    const baseMax = bodyId === 'formula' ? 500 : bodyId === 'wedge' ? 520 : bodyId === 'monster' ? 400 : 440;
    const maxSpeed = isBoosting ? baseMax * 1.48 : baseMax;
    const maxReverse = -180;
    const accel = isBoosting ? 760 : 500;
    const brake = 560;
    const drag = 0.965;
    const turnRate = bodyId === 'monster' ? 2.85 : 3.35;

    if (ctrl.up || isBoosting) {
      car.speed += accel * dt;
    } else if (ctrl.down) {
      car.speed -= brake * dt;
    } else {
      car.speed *= Math.pow(drag, dt * 60);
      if (Math.abs(car.speed) < 4) car.speed = 0;
    }

    car.speed = Math.max(maxReverse, Math.min(maxSpeed, car.speed));

    if (Math.abs(car.speed) > 10) {
      const dir = car.speed >= 0 ? 1 : -1;
      const steerAmt = Math.min(1, Math.abs(car.speed) / 130);
      if (ctrl.left) car.angle -= turnRate * steerAmt * dir * dt;
      if (ctrl.right) car.angle += turnRate * steerAmt * dir * dt;

      // Custom exhaust / turbo particles
      const emitChance = isBoosting ? 0.95 : (ctrl.left || ctrl.right) && Math.abs(car.speed) > 200 ? 0.45 : 0.16;
      if (Math.random() < emitChance) {
        const backX = car.x - Math.cos(car.angle) * (car.w * 0.52);
        const backY = car.y - Math.sin(car.angle) * (car.w * 0.52);
        const col = boostCfg.colors[Math.floor(Math.random() * boostCfg.colors.length)];
        effects.particles.push({
          x: backX + (Math.random() - 0.5) * 10,
          y: backY + (Math.random() - 0.5) * 10,
          vx: -Math.cos(car.angle) * (isBoosting ? 90 : 30) + (Math.random() - 0.5) * 32,
          vy: -Math.sin(car.angle) * (isBoosting ? 90 : 30) + (Math.random() - 0.5) * 32,
          drag: 0.92,
          radius: (isBoosting ? 6 : 4) + Math.random() * 4,
          age: 0,
          duration: isBoosting ? 0.36 : 0.28,
          color: col,
          shape: 'circle',
        });
      }
    }

    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;

    // Outer track boundary
    const margin = Math.max(18, car.h * 0.65);
    let hitWall = false;
    if (car.x < outer.x + margin) {
      car.x = outer.x + margin;
      car.speed *= 0.45;
      hitWall = true;
    } else if (car.x > outer.x + outer.w - margin) {
      car.x = outer.x + outer.w - margin;
      car.speed *= 0.45;
      hitWall = true;
    }
    if (car.y < outer.y + margin) {
      car.y = outer.y + margin;
      car.speed *= 0.45;
      hitWall = true;
    } else if (car.y > outer.y + outer.h - margin) {
      car.y = outer.y + outer.h - margin;
      car.speed *= 0.45;
      hitWall = true;
    }

    // Inner island boundary
    const ix1 = inner.x - margin;
    const ix2 = inner.x + inner.w + margin;
    const iy1 = inner.y - margin;
    const iy2 = inner.y + inner.h + margin;
    if (car.x > ix1 && car.x < ix2 && car.y > iy1 && car.y < iy2) {
      const dLeft = car.x - ix1;
      const dRight = ix2 - car.x;
      const dTop = car.y - iy1;
      const dBottom = iy2 - car.y;
      const minD = Math.min(dLeft, dRight, dTop, dBottom);
      if (minD === dLeft) car.x = ix1;
      else if (minD === dRight) car.x = ix2;
      else if (minD === dTop) car.y = iy1;
      else car.y = iy2;
      car.speed *= 0.5;
      hitWall = true;
    }

    if (hitWall) {
      const nowMs = performance.now();
      if (nowMs - race.lastSoundMs > 120) {
        race.lastSoundMs = nowMs;
        audio.playBounce(Math.abs(car.speed) + 200, 0, 'wall');
      }
    }

    // Lap counter across bottom checkered line
    if (
      race.finishCooldown[i] <= 0 &&
      car.y > finishY1 - 6 &&
      car.y < finishY2 + 6 &&
      race.prevX[i] < finishX &&
      car.x >= finishX
    ) {
      car.laps += 1;
      race.finishCooldown[i] = 2.0;
      spawnBurst(effects, car.x, car.y, car.color, 28);
      audio.playWinner();
    }
  }

  // Car-to-car bump
  if (race.cars.length === 2) {
    const a = race.cars[0];
    const b = race.cars[1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = (a.h + b.h) * 0.72;
    if (dist > 0.01 && dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (minDist - dist) * 0.55;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      spawnBurst(effects, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#ffe066', 6);
    }
  }
}

export function renderRace(ctx, width, height, box, race, effects) {
  const { outer, inner, laneWidth, finishX, finishY1, finishY2 } = race.track;

  // 1. Sleek night-stadium backdrop
  const bg = ctx.createRadialGradient(box.cx, box.cy, 80, box.cx, box.cy, Math.max(width, height) * 0.85);
  bg.addColorStop(0, '#1e293b');
  bg.addColorStop(1, '#090f1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Box infield turf
  ctx.save();
  ctx.fillStyle = '#0f2f24';
  ctx.fillRect(box.x, box.y, box.width, box.height);

  ctx.beginPath();
  for (let x = box.left + 32; x < box.right; x += 32) {
    ctx.moveTo(x, box.top);
    ctx.lineTo(x, box.bottom);
  }
  for (let y = box.top + 32; y < box.bottom; y += 32) {
    ctx.moveTo(box.left, y);
    ctx.lineTo(box.right, y);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 3. Dark asphalt track
  ctx.save();
  ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#1f2430';
  ctx.beginPath();
  ctx.roundRect(outer.x, outer.y, outer.w, outer.h, outer.r);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Red & white racing curbs
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.setLineDash([22, 22]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 4. Dashed center lane line
  const midOff = laneWidth * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 18]);
  ctx.beginPath();
  ctx.roundRect(
    outer.x + midOff,
    outer.y + midOff,
    outer.w - midOff * 2,
    outer.h - midOff * 2,
    Math.max(20, outer.r - midOff * 0.45)
  );
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 5. Turbo boost pads!
  for (const pad of race.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.beginPath();
    ctx.roundRect(-24, -18, 48, 36, 8);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    for (let k = -10; k <= 10; k += 10) {
      ctx.beginPath();
      ctx.moveTo(k - 6, -10);
      ctx.lineTo(k + 5, 0);
      ctx.lineTo(k - 6, 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Inner custom car garage island
  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(inner.x, inner.y, inner.w, inner.h, inner.r);
  ctx.fill();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 16]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 7. Checkered Start / Finish line
  const sq = 12;
  const rows = Math.ceil((finishY2 - finishY1) / sq);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
      const sy = finishY1 + r * sq;
      const sh = Math.min(sq, finishY2 - sy);
      ctx.fillRect(finishX - sq + c * sq, sy, sq, sh);
    }
  }

  // 8. Draw interactive Custom Car Garage right inside the infield!
  drawGarage(ctx, inner, race);

  // 9. Particles
  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    const alpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color || '#ffffff';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius || 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. Draw both custom cars on the track
  for (const car of race.cars) {
    drawCar(ctx, car, 1);
  }

  // 11. Outer border
  ctx.strokeStyle = 'rgba(155, 205, 255, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(box.x, box.y, box.width, box.height);
  ctx.restore();
}

function drawGarage(ctx, inner, race) {
  race.buttons = [];
  const activeIdx = race.editingCar;
  const car = race.cars[activeIdx];
  const p1 = race.cars[0];
  const p2 = race.cars[1];

  const cx = inner.cx;
  const top = inner.y + 18;
  const availW = Math.max(200, inner.w - 32);

  // Title + Lap scores
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillStyle = p1.color;
  ctx.fillText(`P1: LAP ${p1.laps}`, cx - availW * 0.28, top + 12);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('CUSTOM CAR GARAGE', cx, top + 12);
  ctx.fillStyle = p2.color;
  ctx.fillText(`P2: LAP ${p2.laps}`, cx + availW * 0.28, top + 12);

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
  ctx.fillText('Arrows + Shift (Turbo)', cx - availW * 0.28, top + 30);
  ctx.fillText('Click buttons to customize!', cx, top + 30);
  ctx.fillText('WASD + Q (Turbo)', cx + availW * 0.28, top + 30);
  ctx.restore();

  // Switch between editing P1 / P2 + Randomize button
  const btnH = 28;
  const tabY = top + 46;
  const tabW = Math.min(110, availW * 0.28);
  const gap = 8;
  const tabsStart = cx - (tabW * 3 + gap * 2) * 0.5;

  drawButton(ctx, race, tabsStart, tabY, tabW, btnH, 'Edit P1', activeIdx === 0, p1.color, () => {
    race.editingCar = 0;
  });
  drawButton(ctx, race, tabsStart + tabW + gap, tabY, tabW, btnH, 'Edit P2', activeIdx === 1, p2.color, () => {
    race.editingCar = 1;
  });
  drawButton(ctx, race, tabsStart + (tabW + gap) * 2, tabY, tabW, btnH, '🎲 Random', false, '#facc15', () => {
    car.colorIdx = Math.floor(Math.random() * CAR_COLORS.length);
    car.bodyIdx = Math.floor(Math.random() * CAR_BODIES.length);
    car.wheelIdx = Math.floor(Math.random() * CAR_WHEELS.length);
    car.spoilerIdx = Math.floor(Math.random() * CAR_SPOILERS.length);
    car.boostIdx = Math.floor(Math.random() * CAR_BOOSTS.length);
    car.decalIdx = Math.floor(Math.random() * CAR_DECALS.length);
    syncCarColors(car);
  });

  // Live big preview of the car being edited!
  const previewY = tabY + btnH + 34;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.roundRect(cx - 88, previewY - 26, 176, 52, 12);
  ctx.fill();
  ctx.strokeStyle = car.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.translate(cx, previewY);
  const previewCar = { ...car, x: 0, y: 0, angle: 0 };
  drawCar(ctx, previewCar, 1.5);
  ctx.restore();

  // Color swatches row
  const colorY = previewY + 38;
  const sw = Math.min(34, (availW - gap * (CAR_COLORS.length - 1)) / CAR_COLORS.length);
  const totalCW = CAR_COLORS.length * sw + (CAR_COLORS.length - 1) * gap;
  let sx = cx - totalCW * 0.5;
  for (let i = 0; i < CAR_COLORS.length; i++) {
    const col = CAR_COLORS[i];
    const selected = car.colorIdx === i;
    ctx.save();
    ctx.fillStyle = col.body;
    ctx.beginPath();
    ctx.roundRect(sx, colorY, sw, 26, 7);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f8fafc' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    ctx.restore();
    const idx = i;
    race.buttons.push({
      x: sx,
      y: colorY,
      w: sw,
      h: 26,
      action: () => {
        car.colorIdx = idx;
        syncCarColors(car);
      },
    });
    sx += sw + gap;
  }

  // Upgrade cycling buttons row (Body, Wheels, Wing, Boost, Decal)
  const rowY = colorY + 36;
  const items = [
    {
      label: `Body: ${CAR_BODIES[car.bodyIdx].label}`,
      action: () => {
        car.bodyIdx = (car.bodyIdx + 1) % CAR_BODIES.length;
        syncCarColors(car);
      },
    },
    {
      label: `Wheels: ${CAR_WHEELS[car.wheelIdx].label}`,
      action: () => {
        car.wheelIdx = (car.wheelIdx + 1) % CAR_WHEELS.length;
      },
    },
    {
      label: `Wing: ${CAR_SPOILERS[car.spoilerIdx].label}`,
      action: () => {
        car.spoilerIdx = (car.spoilerIdx + 1) % CAR_SPOILERS.length;
      },
    },
    {
      label: `Boost: ${CAR_BOOSTS[car.boostIdx].label}`,
      action: () => {
        car.boostIdx = (car.boostIdx + 1) % CAR_BOOSTS.length;
      },
    },
    {
      label: `Decal: ${CAR_DECALS[car.decalIdx].label}`,
      action: () => {
        car.decalIdx = (car.decalIdx + 1) % CAR_DECALS.length;
      },
    },
  ];

  const maxBtnW = Math.min(130, (availW - gap * 4) / 5);
  const useTwoRows = inner.h < 280 || maxBtnW < 78;
  if (!useTwoRows) {
    const bw = Math.min(126, (availW - gap * (items.length - 1)) / items.length);
    let bx = cx - (items.length * bw + (items.length - 1) * gap) * 0.5;
    for (const item of items) {
      drawButton(ctx, race, bx, rowY, bw, 30, item.label, false, '#38bdf8', item.action);
      bx += bw + gap;
    }
  } else {
    const row1 = items.slice(0, 3);
    const row2 = items.slice(3);
    const bw1 = Math.min(120, (availW - gap * 2) / 3);
    let bx = cx - (row1.length * bw1 + (row1.length - 1) * gap) * 0.5;
    for (const item of row1) {
      drawButton(ctx, race, bx, rowY, bw1, 26, item.label, false, '#38bdf8', item.action);
      bx += bw1 + gap;
    }
    bx = cx - (row2.length * bw1 + (row2.length - 1) * gap) * 0.5;
    for (const item of row2) {
      drawButton(ctx, race, bx, rowY + 32, bw1, 26, item.label, false, '#38bdf8', item.action);
      bx += bw1 + gap;
    }
  }
}

function drawButton(ctx, race, x, y, w, h, label, active, accent, action) {
  ctx.save();
  ctx.fillStyle = active ? accent : 'rgba(30, 41, 59, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = active ? '#f8fafc' : accent;
  ctx.lineWidth = active ? 2.5 : 1.5;
  ctx.stroke();

  ctx.fillStyle = active ? '#0f172a' : '#f8fafc';
  ctx.font = '700 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.5, y + h * 0.5);
  ctx.restore();

  race.buttons.push({ x, y, w, h, action });
}

function drawCar(ctx, car, scale = 1) {
  const bodyId = CAR_BODIES[car.bodyIdx % CAR_BODIES.length].id;
  const wheelScale = CAR_WHEELS[car.wheelIdx % CAR_WHEELS.length].r;
  const spoilerId = CAR_SPOILERS[car.spoilerIdx % CAR_SPOILERS.length].id;
  const decalId = CAR_DECALS[car.decalIdx % CAR_DECALS.length].id;

  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.scale(scale, scale);

  const hw = car.w * 0.5;
  const hh = car.h * 0.5;

  // Tires
  const tw = 11 * wheelScale;
  const th = 5 * wheelScale;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-hw + 4, -hh - th + 2, tw, th);
  ctx.fillRect(hw - 4 - tw, -hh - th + 2, tw, th);
  ctx.fillRect(-hw + 4, hh - 2, tw, th);
  ctx.fillRect(hw - 4 - tw, hh - 2, tw, th);

  // Soft shadow / glow under the car
  ctx.shadowColor = car.color;
  ctx.shadowBlur = 14;

  // Main glossy car body shape
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, car.dark);
  grad.addColorStop(0.55, car.color);
  grad.addColorStop(1, car.accent);
  ctx.fillStyle = grad;

  ctx.beginPath();
  if (bodyId === 'wedge') {
    ctx.moveTo(hw + 4, 0);
    ctx.lineTo(-hw, -hh);
    ctx.lineTo(-hw + 4, 0);
    ctx.lineTo(-hw, hh);
    ctx.closePath();
  } else if (bodyId === 'formula') {
    ctx.moveTo(hw + 5, -4);
    ctx.lineTo(hw + 5, 4);
    ctx.lineTo(-hw + 6, hh);
    ctx.lineTo(-hw, hh);
    ctx.lineTo(-hw, -hh);
    ctx.lineTo(-hw + 6, -hh);
    ctx.closePath();
  } else if (bodyId === 'truck') {
    ctx.roundRect(-hw, -hh, car.w, car.h, 4);
  } else {
    ctx.roundRect(-hw, -hh, car.w, car.h, bodyId === 'monster' ? 6 : 8);
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  // Decals
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  if (decalId === 'stripe') {
    ctx.fillRect(-hw + 4, -2, car.w - 8, 4);
  } else if (decalId === 'double') {
    ctx.fillRect(-hw + 4, -5, car.w - 8, 3);
    ctx.fillRect(-hw + 4, 2, car.w - 8, 3);
  } else if (decalId === 'stars') {
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', -hw + 12, 0);
    ctx.fillText('★', hw - 12, 0);
  }

  // Windshield & cockpit
  ctx.fillStyle = 'rgba(15, 25, 45, 0.85)';
  ctx.beginPath();
  if (bodyId === 'truck') {
    ctx.roundRect(-2, -hh + 4, 14, car.h - 8, 3);
  } else {
    ctx.roundRect(-7, -hh + 4, 16, car.h - 8, 4);
  }
  ctx.fill();

  // Truck bed
  if (bodyId === 'truck') {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(-hw + 4, -hh + 4, 18, car.h - 8);
  }

  // Spoiler / Wing
  if (spoilerId === 'wing') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-hw - 2, -hh - 2, 6, car.h + 4);
    ctx.fillStyle = car.accent;
    ctx.fillRect(-hw - 1, -hh - 1, 4, car.h + 2);
  } else if (spoilerId === 'double') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-hw - 3, -hh - 4, 5, car.h + 8);
    ctx.fillRect(-hw + 4, -hh - 3, 4, car.h + 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-hw - 2, -hh - 3, 3, car.h + 6);
  }

  // Headlights
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(hw - 3, -hh + 5, 2.5, 0, Math.PI * 2);
  ctx.arc(hw - 3, hh - 5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
