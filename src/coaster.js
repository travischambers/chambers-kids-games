import { audio } from './audio.js';
import { spawnBurst } from './effects.js';

/**
 * Working Roller Coaster Builder & Rider!
 * - Smooth spline track with a lift hill, giant drop, 360° loop-de-loop, and airtime hills!
 * - Real gravity + momentum physics driving a train of cheering coaster cars.
 * - Drag glowing nodes to reshape the track LIVE while riding!
 * - Click bottom buttons to add loops, add more cars, turbo boost, or reset the track!
 */

export function createCoasterState(box) {
  const s = {
    nodes: [],
    samples: [],
    totalLen: 0,
    s: 0, // distance along track for lead car
    speed: 140,
    numCars: 4,
    keys: new Set(),
    dragIdx: -1,
    hasLoop: true,
    camX: 0,
    worldW: 4200,
    buttons: [],
    clouds: [
      { x: 0.14, y: 0.14, r: 34, v: 9 },
      { x: 0.45, y: 0.1, r: 42, v: 6 },
      { x: 0.78, y: 0.18, r: 30, v: 11 },
      { x: 0.92, y: 0.12, r: 26, v: 7 },
    ],
    cheerCooldown: 0,
    lastLoopIdx: -1,
  };
  resetCoaster(s, box);
  return s;
}

export function resetCoaster(s, box) {
  const h = Math.max(400, box.height);
  const worldW = Math.max(3600, box.width * 3.4);
  s.worldW = worldW;
  const left = 60;
  const span = worldW - 120;
  const base = box.bottom - 92;

  s.hasLoop = true;
  s.nodes = [
    { x: left + span * 0.0, y: base - 20 },
    { x: left + span * 0.06, y: base - h * 0.58 }, // giant first lift hill!
    { x: left + span * 0.13, y: base - 8 }, // mega drop!
    { x: left + span * 0.19, y: base - h * 0.42 }, // camelback 1
    { x: left + span * 0.26, y: base - 6 }, // loop 1 valley
    { x: left + span * 0.33, y: base - h * 0.32 }, // bunny hop 1
    { x: left + span * 0.39, y: base - 24 },
    { x: left + span * 0.45, y: base - h * 0.46 }, // big hill 2
    { x: left + span * 0.52, y: base - 10 },
    { x: left + span * 0.58, y: base - h * 0.62 }, // SUPER SKY PEAK!
    { x: left + span * 0.66, y: base - 6 }, // giant plunge into loop 2!
    { x: left + span * 0.74, y: base - h * 0.36 }, // airtime hill
    { x: left + span * 0.81, y: base - 20 },
    { x: left + span * 0.88, y: base - h * 0.48 }, // final big hill
    { x: left + span * 0.94, y: base - 12 }, // swoop down
    { x: left + span * 1.0, y: base - 24 }, // station return
  ];
  rebuildSamples(s);
  s.s = 0;
  s.camX = 0;
  s.speed = 240;
  s.lastLoopIdx = -1;
}

export function resizeCoaster(s, box) {
  if (!s.nodes.length) {
    resetCoaster(s, box);
    return;
  }
  const minX = s.nodes[0].x;
  const maxX = s.nodes[s.nodes.length - 1].x;
  const oldW = Math.max(100, maxX - minX);
  const left = box.left + 44;
  const newW = Math.max(200, box.width - 88);
  const base = box.bottom - 92;

  for (const n of s.nodes) {
    const rx = (n.x - minX) / oldW;
    n.x = left + rx * newW;
    n.y = Math.max(box.top + 60, Math.min(base, n.y));
  }
  rebuildSamples(s);
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function rebuildSamples(s) {
  const pts = [];
  const n = s.nodes;
  if (n.length < 2) return;

  const segSteps = 22;
  for (let i = 0; i < n.length - 1; i++) {
    const p0 = n[Math.max(0, i - 1)];
    const p1 = n[i];
    const p2 = n[i + 1];
    const p3 = n[Math.min(n.length - 1, i + 2)];
    for (let k = 0; k < segSteps; k++) {
      pts.push(catmullRom(p0, p1, p2, p3, k / segSteps));
    }
  }
  pts.push({ ...n[n.length - 1] });

  // Inject TWO 360° loops + a GIANT 360° MEGA LOOP at the end!
  if (s.hasLoop && pts.length > 60) {
    const loopSpecs = [
      { frac: 0.93, r: 118 }, // HUGE finale loop at the end!
      { frac: 0.68, r: 78 },
      { frac: 0.26, r: 76 },
    ]; // back-to-front so indices stay exact!
    for (const spec of loopSpecs) {
      const loopCenterIdx = Math.floor(pts.length * spec.frac);
      const anchor = pts[loopCenterIdx];
      const loopR = spec.r;
      const loopPts = [];
      const steps = 46;
      for (let k = 0; k <= steps; k++) {
        const a = Math.PI * 0.5 - (k / steps) * Math.PI * 2;
        loopPts.push({
          x: anchor.x + Math.cos(a) * loopR,
          y: anchor.y - loopR + Math.sin(a) * loopR,
          isLoop: true,
        });
      }
      pts.splice(loopCenterIdx, 1, ...loopPts);
    }
  }

  // Compute cumulative arc length & tangent angle
  let total = 0;
  const samples = [];
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    samples.push({
      x: pts[i].x,
      y: pts[i].y,
      angle,
      d: total,
      isLoop: Boolean(pts[i].isLoop),
    });
  }
  s.samples = samples;
  s.totalLen = Math.max(10, total);
}

function sampleAt(s, dist) {
  const arr = s.samples;
  if (!arr.length) return { x: 200, y: 200, angle: 0, isLoop: false };
  let d = dist % s.totalLen;
  if (d < 0) d += s.totalLen;

  let lo = 0;
  let hi = arr.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].d <= d) lo = mid;
    else hi = mid;
  }
  const a = arr[lo];
  const b = arr[hi];
  const span = Math.max(0.0001, b.d - a.d);
  const t = Math.max(0, Math.min(1, (d - a.d) / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle,
    isLoop: a.isLoop || b.isLoop,
  };
}

export function setupCoasterInput(canvas, state) {
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'coaster' || !state.coaster) return;
    audio.unlock();
    const s = state.coaster;
    const pt = getPos(e);

    // Bottom buttons
    for (const b of s.buttons) {
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
        b.action();
        audio.playBounce(560, 0, 'top');
        return;
      }
    }

    // Drag nearest track control node (convert screen X to world X!)
    const wx = pt.x + (s.camX || 0);
    let best = -1;
    let bestD = 34;
    for (let i = 0; i < s.nodes.length; i++) {
      const d = Math.hypot(s.nodes[i].x - wx, s.nodes[i].y - pt.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best !== -1) {
      s.dragIdx = best;
      e.preventDefault();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.mode !== 'coaster' || !state.coaster) return;
    const s = state.coaster;
    if (s.dragIdx === -1) return;
    const pt = getPos(e);
    const wx = pt.x + (s.camX || 0);
    const box = state.box;
    const node = s.nodes[s.dragIdx];
    node.y = Math.max(box.top + 60, Math.min(box.bottom - 90, pt.y));
    if (s.dragIdx > 0 && s.dragIdx < s.nodes.length - 1) {
      const minX = s.nodes[s.dragIdx - 1].x + 48;
      const maxX = s.nodes[s.dragIdx + 1].x - 48;
      node.x = Math.max(minX, Math.min(maxX, wx));
    }
    rebuildSamples(s);
  });

  const endDrag = () => {
    if (state.coaster) state.coaster.dragIdx = -1;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
}

export function updateCoaster(s, effects, dt) {
  if (!s.samples.length) return;
  const keys = s.keys || new Set();
  if (s.cheerCooldown > 0) s.cheerCooldown -= dt;

  // Drift clouds gently
  for (const c of s.clouds) {
    c.x += (c.v / Math.max(800, window.innerWidth)) * dt;
    if (c.x > 1.08) c.x = -0.08;
  }

  const head = sampleAt(s, s.s);
  const boosting = keys.has('w') || keys.has('arrowup') || keys.has('shift') || keys.has('e');
  const braking = keys.has('s') || keys.has('arrowdown');

  // Real roller coaster gravity along the slope!
  const slopeAccel = Math.sin(head.angle) * 480;
  s.speed += slopeAccel * dt;

  // Chain lift boost up the first hill + keep thrilling minimum momentum!
  const frac = (s.s % s.totalLen) / s.totalLen;
  if (frac < 0.14 && s.speed < 190) {
    s.speed += 320 * dt;
  } else if (head.isLoop && s.speed < 330) {
    s.speed += 480 * dt; // powered loop booster so kids never get stuck upside-down!
  }

  if (boosting) {
    s.speed += 580 * dt;
  } else if (braking) {
    s.speed *= Math.pow(0.86, dt * 60);
  }

  // Gentle air drag & comfortable speed bounds
  s.speed *= Math.pow(0.996, dt * 60);
  if (!braking && s.speed < 120) s.speed = 120;
  s.speed = Math.max(40, Math.min(820, s.speed));

  const prevS = s.s;
  s.s = (s.s + s.speed * dt) % s.totalLen;

  // Smooth scrolling camera follows the lead coaster car!
  const newHead = sampleAt(s, s.s);
  const viewW = Math.max(400, window.innerWidth);
  const targetCam = Math.max(0, Math.min((s.worldW || 3600) - viewW, newHead.x - viewW * 0.42));
  if (s.dragIdx === -1) {
    s.camX = (s.camX || 0) + (targetCam - (s.camX || 0)) * Math.min(1, dt * 6);
  }

  // Exciting whoosh & confetti when looping or blasting over the finish!
  if (s.s < prevS) {
    spawnBurst(effects, head.x, head.y, '#facc15', 18);
    audio.playWinner();
  }
  if ((boosting || s.speed > 430) && Math.random() < 0.65) {
    const tail = sampleAt(s, s.s - (s.numCars - 1) * 32 - 18);
    effects.particles.push({
      x: tail.x + (Math.random() - 0.5) * 10,
      y: tail.y + (Math.random() - 0.5) * 10,
      vx: -Math.cos(tail.angle) * 80 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(tail.angle) * 80 + (Math.random() - 0.5) * 40,
      drag: 0.92,
      radius: 5 + Math.random() * 4,
      age: 0,
      duration: 0.35,
      color: boosting ? (Math.random() < 0.5 ? '#fb923c' : '#fde047') : 'rgba(255,255,255,0.65)',
      shape: 'circle',
    });
  }
}

export function renderCoaster(ctx, width, height, box, s, effects) {
  // 1. Bright sunny theme park sky!
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0ea5e9');
  sky.addColorStop(0.6, '#7dd3fc');
  sky.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Fluffy moving clouds
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of s.clouds) {
    const cx = c.x * width;
    const cy = c.y * height;
    ctx.beginPath();
    ctx.arc(cx, cy, c.r, 0, Math.PI * 2);
    ctx.arc(cx + c.r * 0.75, cy + 6, c.r * 0.72, 0, Math.PI * 2);
    ctx.arc(cx - c.r * 0.75, cy + 8, c.r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling green hills behind the park
  const groundY = box.bottom - 78;
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, groundY - 26);
  ctx.quadraticCurveTo(width * 0.25, groundY - 82, width * 0.5, groundY - 20);
  ctx.quadraticCurveTo(width * 0.78, groundY - 76, width, groundY - 18);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, groundY, width, height - groundY);

  // Scroll the world camera so kids race across the huge roller coaster!
  ctx.save();
  ctx.translate(-(s.camX || 0), 0);

  // 2. Crisp steel support pillars under the track
  if (s.samples.length > 0) {
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.7)';
    ctx.lineWidth = 4;
    for (let i = 0; i < s.samples.length; i += 6) {
      const p = s.samples[i];
      if (p.isLoop && p.y < groundY - 120) continue;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, groundY);
      ctx.stroke();
    }

    // 3. Thick wooden ties + glowing red/yellow steel rails!
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 14;
    ctx.beginPath();
    s.samples.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 4. Draggable track hill handles (so kids can reshape hills live!)
  for (let i = 0; i < s.nodes.length; i++) {
    const n = s.nodes[i];
    const active = s.dragIdx === i;
    ctx.save();
    ctx.fillStyle = active ? '#fde047' : 'rgba(255, 255, 255, 0.85)';
    ctx.strokeStyle = active ? '#ea580c' : '#0284c7';
    ctx.lineWidth = active ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(n.x, n.y, active ? 13 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 5. Particles (boost flames & wind confetti!)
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

  // 6. Roller coaster train with cheering riders!
  const carColors = ['#ff4fa3', '#38bdf8', '#facc15', '#a855f7', '#22c55e', '#fb923c'];
  for (let c = s.numCars - 1; c >= 0; c--) {
    const p = sampleAt(s, s.s - c * 34);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-10, -2, 4.5, 0, Math.PI * 2);
    ctx.arc(10, -2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Cheering rider inside with hands UP!
    const handsUp = s.speed > 260 || p.isLoop;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -22, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    if (handsUp) {
      ctx.beginPath();
      ctx.moveTo(-4, -17);
      ctx.lineTo(-10, -29);
      ctx.moveTo(4, -17);
      ctx.lineTo(10, -29);
      ctx.stroke();
    }

    // Glossy coaster car shell
    ctx.fillStyle = carColors[c % carColors.length];
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -18, 32, 16, 6);
    ctx.fill();
    ctx.stroke();

    // Front headlight on the lead car
    if (c === 0) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(14, -10, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Exit scrolling world camera before drawing the HUD!
  ctx.restore();

  // 7. Top title & speed badge
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 165, 14, 330, 36, 18);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mph = Math.round(s.speed * 0.16);
  ctx.fillText(`🎢 ROLLER COASTER  •  ${mph} MPH  •  Drag white dots!`, width * 0.5, 32);
  ctx.restore();

  // 8. Interactive bottom control bar
  s.buttons = [];
  const barY = height - 60;
  const defs = [
    {
      label: s.hasLoop ? 'Loop: ON' : 'Loop: OFF',
      color: s.hasLoop ? '#facc15' : '#64748b',
      action: () => {
        s.hasLoop = !s.hasLoop;
        rebuildSamples(s);
      },
    },
    {
      label: `Cars: ${s.numCars} (+1)`,
      color: '#38bdf8',
      action: () => {
        s.numCars = s.numCars >= 6 ? 1 : s.numCars + 1;
      },
    },
    {
      label: '🔥 TURBO!',
      color: '#fb923c',
      action: () => {
        s.speed = Math.min(820, s.speed + 360);
        const h = sampleAt(s, s.s);
        spawnBurst(effects, h.x, h.y, '#fb923c', 16);
      },
    },
    {
      label: 'Reset Track',
      color: '#f472b6',
      action: () => {
        resetCoaster(s, box);
      },
    },
  ];
  const bw = 124;
  const bh = 40;
  const gap = 10;
  let bx = width * 0.5 - (defs.length * bw + (defs.length - 1) * gap) * 0.5;
  for (const d of defs) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, barY, bw, bh, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.label, bx + bw * 0.5, barY + bh * 0.5);
    ctx.restore();
    s.buttons.push({ x: bx, y: barY, w: bw, h: bh, action: d.action });
    bx += bw + gap;
  }
}
