import { audio } from './audio.js';
import { spawnBurst } from './effects.js';

/**
 * Top-down 2-player Race Car Track mode inside the flat enclosed box.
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
  };
  resetRace(race, box);
  return race;
}

export function computeTrack(box) {
  const pad = Math.min(box.width, box.height) * 0.06;
  const outer = {
    x: box.left + pad,
    y: box.top + pad,
    w: box.width - pad * 2,
    h: box.height - pad * 2,
  };
  outer.cx = outer.x + outer.w * 0.5;
  outer.cy = outer.y + outer.h * 0.5;
  outer.r = Math.min(outer.w, outer.h) * 0.34;

  // Track lane width generously sized for two cars side-by-side
  const laneWidth = Math.max(96, Math.min(180, Math.min(outer.w, outer.h) * 0.27));
  const inner = {
    x: outer.x + laneWidth,
    y: outer.y + laneWidth,
    w: Math.max(80, outer.w - laneWidth * 2),
    h: Math.max(60, outer.h - laneWidth * 2),
  };
  inner.cx = inner.x + inner.w * 0.5;
  inner.cy = inner.y + inner.h * 0.5;
  inner.r = Math.max(24, outer.r - laneWidth * 0.65);

  const finishX = outer.cx;
  const finishY1 = inner.y + inner.h;
  const finishY2 = outer.y + outer.h;

  return { outer, inner, laneWidth, finishX, finishY1, finishY2 };
}

export function resetRace(race, box) {
  race.track = computeTrack(box);
  const { finishX, finishY1, finishY2 } = race.track;
  const midY = (finishY1 + finishY2) * 0.5;
  const laneOffset = Math.min(26, (finishY2 - finishY1) * 0.24);

  race.cars = [
    {
      id: 0,
      name: 'Red',
      color: '#ff3b5c',
      accent: '#ffb3c1',
      dark: '#8f0d2b',
      x: finishX - 28,
      y: midY - laneOffset,
      angle: 0, // facing right along bottom straight
      speed: 0,
      w: 44,
      h: 24,
      laps: 0,
    },
    {
      id: 1,
      name: 'Blue',
      color: '#00c2ff',
      accent: '#b8f0ff',
      dark: '#005b8f',
      x: finishX - 28,
      y: midY + laneOffset,
      angle: 0,
      speed: 0,
      w: 44,
      h: 24,
      laps: 0,
    },
  ];
  race.prevX = [race.cars[0].x, race.cars[1].x];
  race.finishCooldown = [0, 0];
}

export function resizeRace(race, box) {
  const oldOuter = race.track.outer;
  const newTrack = computeTrack(box);
  race.track = newTrack;

  for (const car of race.cars) {
    const rx = oldOuter.w > 0 ? (car.x - oldOuter.x) / oldOuter.w : 0.5;
    const ry = oldOuter.h > 0 ? (car.y - oldOuter.y) / oldOuter.h : 0.8;
    car.x = newTrack.outer.x + Math.max(0.05, Math.min(0.95, rx)) * newTrack.outer.w;
    car.y = newTrack.outer.y + Math.max(0.05, Math.min(0.95, ry)) * newTrack.outer.h;
  }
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
    },
    {
      up: keys.has('w'),
      down: keys.has('s'),
      left: keys.has('a'),
      right: keys.has('d'),
    },
  ];

  const maxSpeed = 420;
  const maxReverse = -160;
  const accel = 460;
  const brake = 520;
  const drag = 0.965;
  const turnRate = 3.2;

  for (let i = 0; i < race.cars.length; i++) {
    const car = race.cars[i];
    const ctrl = controls[i];
    race.prevX[i] = car.x;
    if (race.finishCooldown[i] > 0) race.finishCooldown[i] -= dt;

    if (ctrl.up) {
      car.speed += accel * dt;
    } else if (ctrl.down) {
      car.speed -= brake * dt;
    } else {
      car.speed *= Math.pow(drag, dt * 60);
      if (Math.abs(car.speed) < 4) car.speed = 0;
    }

    car.speed = Math.max(maxReverse, Math.min(maxSpeed, car.speed));

    // Steering scales naturally with speed so cars don't spin in place
    if (Math.abs(car.speed) > 12) {
      const dir = car.speed >= 0 ? 1 : -1;
      const steerAmt = Math.min(1, Math.abs(car.speed) / 140);
      if (ctrl.left) car.angle -= turnRate * steerAmt * dir * dt;
      if (ctrl.right) car.angle += turnRate * steerAmt * dir * dt;

      // Subtle tire smoke sparks when carving fast turns
      if ((ctrl.left || ctrl.right) && Math.abs(car.speed) > 220 && Math.random() < 0.35) {
        const backX = car.x - Math.cos(car.angle) * (car.w * 0.45);
        const backY = car.y - Math.sin(car.angle) * (car.w * 0.45);
        effects.particles.push({
          x: backX + (Math.random() - 0.5) * 8,
          y: backY + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28,
          drag: 0.94,
          radius: 4 + Math.random() * 3,
          age: 0,
          duration: 0.35,
          color: 'rgba(220, 235, 255, 0.45)',
          shape: 'circle',
        });
      }
    }

    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;

    // Bounce cleanly off outer track boundary
    const margin = 18;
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

    // Bounce cleanly off inner grass island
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

    // Count laps crossing the checkered finish line left-to-right along the bottom straight
    if (
      race.finishCooldown[i] <= 0 &&
      car.y > finishY1 - 6 &&
      car.y < finishY2 + 6 &&
      race.prevX[i] < finishX &&
      car.x >= finishX
    ) {
      car.laps += 1;
      race.finishCooldown[i] = 2.0;
      spawnBurst(effects, car.x, car.y, car.color, 26);
      audio.playWinner();
    }
  }

  // Gentle car-to-car bump!
  if (race.cars.length === 2) {
    const a = race.cars[0];
    const b = race.cars[1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = 34;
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

  // 1. Deep navy background
  const bg = ctx.createRadialGradient(box.cx, box.cy, 80, box.cx, box.cy, Math.max(width, height) * 0.8);
  bg.addColorStop(0, '#0d1b34');
  bg.addColorStop(1, '#060c18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Flat enclosed box frame
  ctx.save();
  ctx.fillStyle = '#0f292b'; // Subtle dark science-museum turf backdrop inside box
  ctx.fillRect(box.x, box.y, box.width, box.height);

  // Subtle turf grid
  ctx.beginPath();
  for (let x = box.left + 32; x < box.right; x += 32) {
    ctx.moveTo(x, box.top);
    ctx.lineTo(x, box.bottom);
  }
  for (let y = box.top + 32; y < box.bottom; y += 32) {
    ctx.moveTo(box.left, y);
    ctx.lineTo(box.right, y);
  }
  ctx.strokeStyle = 'rgba(110, 231, 183, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 3. Outer glowing track border & dark asphalt surface
  ctx.save();
  ctx.shadowColor = 'rgba(90, 175, 255, 0.35)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#20293a';
  ctx.beginPath();
  ctx.roundRect(outer.x, outer.y, outer.w, outer.h, outer.r);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Red & white racing curb ring
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.setLineDash([22, 22]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 4. Dashed racing lane center line
  const midOff = laneWidth * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 230, 130, 0.55)';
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

  // 5. Inner grass island with crisp curb
  ctx.save();
  ctx.fillStyle = '#113032';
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

  // 6. Checkered Start / Finish Line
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

  // 7. Clean minimal lap counters inside the infield
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillStyle = '#ff6b81';
  ctx.fillText(`RED: LAP ${race.cars[0].laps}`, inner.cx - 88, inner.cy - 10);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`BLUE: LAP ${race.cars[1].laps}`, inner.cx + 88, inner.cy - 10);

  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(220, 238, 255, 0.65)';
  ctx.fillText('Arrow Keys', inner.cx - 88, inner.cy + 16);
  ctx.fillText('WASD Keys', inner.cx + 88, inner.cy + 16);
  ctx.restore();

  // 8. Particles (tire smoke + lap confetti!)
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

  // 9. Draw both sleek top-down race cars
  for (const car of race.cars) {
    drawCar(ctx, car);
  }

  // 10. Crisp glowing outer box border
  ctx.strokeStyle = 'rgba(155, 205, 255, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(box.x, box.y, box.width, box.height);
  ctx.restore();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  const hw = car.w * 0.5;
  const hh = car.h * 0.5;

  // Soft shadow / glow under the car
  ctx.shadowColor = car.color;
  ctx.shadowBlur = 14;

  // 4 tires
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-hw + 5, -hh - 3, 11, 5);
  ctx.fillRect(hw - 16, -hh - 3, 11, 5);
  ctx.fillRect(-hw + 5, hh - 2, 11, 5);
  ctx.fillRect(hw - 16, hh - 2, 11, 5);

  // Main glossy car body
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, car.dark);
  grad.addColorStop(0.55, car.color);
  grad.addColorStop(1, car.accent);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, car.w, car.h, 8);
  ctx.fill();
  ctx.shadowBlur = 0;

  // White racing stripe
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillRect(-hw + 3, -2, car.w - 6, 4);

  // Windshield & cockpit
  ctx.fillStyle = 'rgba(15, 25, 45, 0.85)';
  ctx.beginPath();
  ctx.roundRect(-6, -hh + 4, 15, car.h - 8, 4);
  ctx.fill();

  // Headlights
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(hw - 3, -hh + 5, 2.5, 0, Math.PI * 2);
  ctx.arc(hw - 3, hh - 5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
