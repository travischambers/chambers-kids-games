import { audio } from '../../shared/audio.js';
import { spawnBurst } from '../../shared/effects.js';

/**
 * Motorcycle Stunt Arena!
 * - Control the stunt bike with Arrow Keys or WASD:
 *   - D / Right: Gas (turbo speed up ramps!)
 *   - A / Left: Brake / Reverse
 *   - Hold Left/Right in the air: Backflip & Frontflip spins!
 *   - W / Up / Shift: Turbo Boost / Bunny Hop!
 * - Launch off giant ramps through flaming hoops and land flips for huge pop-up bonuses!
 */

export function createMotoState(box) {
  const s = {
    bike: {
      x: 160,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      angVel: 0,
      grounded: false,
      airSpin: 0,
      flips: 0,
      boost: 0,
    },
    ramps: [],
    hoops: [],
    stars: [],
    popups: [],
    keys: new Set(),
    camX: 0,
    worldW: 4800,
    score: 0,
    groundY: 0,
    touch: { left: false, right: false, up: false, boost: false },
    buttons: [],
  };
  resetMoto(s, box);
  return s;
}

export function resetMoto(s, box) {
  const g = box.bottom - 74;
  s.groundY = g;
  s.score = 0;
  s.camX = 0;
  s.popups = [];

  s.bike = {
    x: 140,
    y: g - 28,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    grounded: true,
    airSpin: 0,
    flips: 0,
    boost: 0,
  };

  // Giant stunt ramps across the arena!
  s.ramps = [
    { x1: 420, x2: 640, h: 110, type: 'up' },
    { x1: 980, x2: 1220, h: 155, type: 'up' },
    { x1: 1580, x2: 1780, h: 95, type: 'kicker' },
    { x1: 2040, x2: 2340, h: 200, type: 'up' }, // MEGA RAMP!
    { x1: 2760, x2: 2980, h: 130, type: 'up' },
    { x1: 3320, x2: 3640, h: 225, type: 'up' }, // SKY RAMP!
    { x1: 4040, x2: 4280, h: 150, type: 'up' },
  ];

  // Flaming stunt hoops in mid-air!
  s.hoops = [
    { x: 790, y: g - 190, r: 58, hit: false },
    { x: 1400, y: g - 260, r: 62, hit: false },
    { x: 2560, y: g - 310, r: 68, hit: false },
    { x: 3860, y: g - 340, r: 72, hit: false },
  ];

  // Bonus stars along jump arcs
  s.stars = [];
  for (const r of s.ramps) {
    const cx = r.x2 + 160;
    for (let i = 0; i < 3; i++) {
      s.stars.push({
        x: cx - 55 + i * 55,
        y: g - r.h - 90 - (i === 1 ? 36 : 0),
        collected: false,
      });
    }
  }
}

export function resizeMoto(s, box) {
  const newG = box.bottom - 74;
  const dy = newG - s.groundY;
  s.groundY = newG;
  s.bike.y += dy;
  for (const h of s.hoops) h.y += dy;
  for (const st of s.stars) st.y += dy;
}

export function setupMotoInput(canvas, state) {
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function updateTouch(e, isDown) {
    if (state.mode !== 'moto' || !state.moto) return;
    const s = state.moto;
    if (!s.touch) s.touch = { left: false, right: false, up: false, boost: false };
    if (!isDown) {
      s.touch.left = false;
      s.touch.right = false;
      s.touch.up = false;
      s.touch.boost = false;
      return;
    }
    const pt = getPos(e);
    for (const btn of s.buttons || []) {
      if (pt.x >= btn.x && pt.x <= btn.x + btn.w && pt.y >= btn.y && pt.y <= btn.y + btn.h) {
        s.touch[btn.key] = true;
        e.preventDefault();
        return;
      }
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'moto' || !state.moto) return;
    audio.unlock();
    canvas.focus?.();
    updateTouch(e, true);
  });
  canvas.addEventListener('pointerup', (e) => updateTouch(e, false));
  canvas.addEventListener('pointercancel', (e) => updateTouch(e, false));
}

function groundHeightAt(s, x) {
  let y = s.groundY;
  let slope = 0;
  for (const r of s.ramps) {
    if (x >= r.x1 && x <= r.x2) {
      const t = (x - r.x1) / (r.x2 - r.x1);
      const curve = r.type === 'kicker' ? t * t : Math.pow(t, 1.35);
      const ry = s.groundY - r.h * curve;
      if (ry < y) {
        y = ry;
        const dCurve = r.type === 'kicker' ? 2 * t : 1.35 * Math.pow(Math.max(0.01, t), 0.35);
        slope = Math.atan2(-r.h * dCurve, r.x2 - r.x1);
      }
    }
  }
  return { y, slope };
}

function addPopup(s, x, y, text, color) {
  s.popups.push({ x, y, text, color, age: 0, dur: 1.25 });
}

export function updateMoto(s, effects, dt) {
  const b = s.bike;
  const keys = s.keys || new Set();
  const touch = s.touch || {};
  const right = keys.has('arrowright') || keys.has('d') || touch.right;
  const left = keys.has('arrowleft') || keys.has('a') || touch.left;
  const up = keys.has('arrowup') || keys.has('w') || touch.up;
  const boost = keys.has('shift') || keys.has('e') || touch.boost;

  // Snappy arcade acceleration so even a tap launches the bike!
  if (right) {
    b.vx += (boost ? 920 : 680) * dt;
  } else if (left) {
    b.vx -= 520 * dt;
  } else if (b.grounded) {
    b.vx *= Math.pow(0.972, dt * 60);
  }

  // Turbo flames!
  if ((boost || up) && b.grounded) {
    b.vx += 260 * dt;
    b.boost = 0.25;
  }
  if (b.boost > 0) b.boost -= dt;

  // Bunny hop / jump!
  if (up && b.grounded) {
    b.vy = -440;
    b.grounded = false;
    spawnBurst(effects, b.x, b.y + 16, '#fde047', 10);
    audio.playBounce(320, 0, 'top');
  }

  b.vx = Math.max(-240, Math.min(820, b.vx));

  // Air flips!
  if (!b.grounded) {
    if (left) b.angVel -= 14 * dt;
    if (right) b.angVel += 12 * dt;
    b.angVel = Math.max(-9.5, Math.min(9.5, b.angVel));
    b.angle += b.angVel * dt;
    b.airSpin += b.angVel * dt;
  }

  // Gravity & motion
  const prevG = groundHeightAt(s, b.x);
  b.vy += 940 * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // Loop back smoothly at end of the arena
  if (b.x > s.worldW - 60) {
    b.x = 120;
    s.camX = 0;
    for (const h of s.hoops) h.hit = false;
    for (const st of s.stars) st.collected = false;
    addPopup(s, b.x + 80, b.y - 60, 'NEW RUN!', '#38bdf8');
  }
  if (b.x < 40) {
    b.x = 40;
    b.vx = 0;
  }

  const surf = groundHeightAt(s, b.x);
  const footY = b.y + 20;

  if (footY >= surf.y && b.vy >= -40) {
    // Detect landed flips!
    if (!b.grounded && Math.abs(b.airSpin) > Math.PI * 1.45) {
      const flips = Math.max(1, Math.round(Math.abs(b.airSpin) / (Math.PI * 2)));
      const pts = flips * 250;
      s.score += pts;
      const label = flips >= 2 ? `${flips}x FLIP!! +${pts}` : b.airSpin < 0 ? `BACKFLIP! +${pts}` : `FRONTFLIP! +${pts}`;
      addPopup(s, b.x, b.y - 54, label, '#facc15');
      spawnBurst(effects, b.x, b.y, '#facc15', 22);
      audio.playWinner();
    }
    b.y = surf.y - 20;
    b.vy = 0;
    b.grounded = true;
    b.airSpin = 0;
    b.angVel = 0;
    // Launch cleanly off ramp lip!
    if (prevG.y < surf.y - 14 && b.vx > 180) {
      b.vy = -Math.min(640, b.vx * 0.86);
      b.grounded = false;
      spawnBurst(effects, b.x, b.y + 18, '#fb923c', 12);
    } else {
      b.angle += (surf.slope - b.angle) * Math.min(1, dt * 14);
    }
  } else {
    b.grounded = false;
  }

  // Exhaust smoke / turbo fire
  if ((right || boost) && Math.random() < (boost ? 0.9 : 0.45)) {
    effects.particles.push({
      x: b.x - Math.cos(b.angle) * 26,
      y: b.y - Math.sin(b.angle) * 26 + 8,
      vx: -Math.cos(b.angle) * 65 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(b.angle) * 65 + (Math.random() - 0.5) * 30,
      drag: 0.92,
      radius: (boost ? 7 : 4.5) + Math.random() * 3,
      age: 0,
      duration: 0.3,
      color: boost ? (Math.random() < 0.5 ? '#fb923c' : '#fde047') : 'rgba(226, 232, 240, 0.55)',
      shape: 'circle',
    });
  }

  // Flaming hoops!
  for (const h of s.hoops) {
    if (!h.hit && Math.hypot(b.x - h.x, b.y - h.y) < h.r + 10) {
      h.hit = true;
      s.score += 500;
      addPopup(s, h.x, h.y - 50, 'FIRE HOOP! +500', '#fb923c');
      spawnBurst(effects, h.x, h.y, '#fb923c', 26);
      audio.playWinner();
    }
  }

  // Bonus stars!
  for (const st of s.stars) {
    if (!st.collected && Math.hypot(b.x - st.x, b.y - st.y) < 34) {
      st.collected = true;
      s.score += 100;
      spawnBurst(effects, st.x, st.y, '#facc15', 10);
      audio.playBounce(780, 0, 'top');
    }
  }

  // Popups
  for (let i = s.popups.length - 1; i >= 0; i--) {
    s.popups[i].age += dt;
    s.popups[i].y -= 44 * dt;
    if (s.popups[i].age >= s.popups[i].dur) s.popups.splice(i, 1);
  }

  // Smooth scrolling camera ahead of the bike
  const viewW = Math.max(400, window.innerWidth);
  const targetCam = Math.max(0, Math.min(s.worldW - viewW, b.x - viewW * 0.32));
  s.camX += (targetCam - s.camX) * Math.min(1, dt * 8);
}

export function renderMoto(ctx, width, height, box, s, effects) {
  // 1. Sunset stadium sky!
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(0.45, '#4338ca');
  sky.addColorStop(0.82, '#f97316');
  sky.addColorStop(1, '#fde047');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(-s.camX, 0);

  // Dirt arena floor
  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, s.groundY, s.worldW, height - s.groundY);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, s.groundY, s.worldW, 10);

  // Giant wooden/metal stunt ramps
  for (const r of s.ramps) {
    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r.x1, s.groundY);
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const curve = r.type === 'kicker' ? t * t : Math.pow(t, 1.35);
      ctx.lineTo(r.x1 + (r.x2 - r.x1) * t, s.groundY - r.h * curve);
    }
    ctx.lineTo(r.x2, s.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright racing stripe along ramp top
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const curve = r.type === 'kicker' ? t * t : Math.pow(t, 1.35);
      const px = r.x1 + (r.x2 - r.x1) * t;
      const py = s.groundY - r.h * curve;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Flaming hoops!
  for (const h of s.hoops) {
    ctx.save();
    ctx.strokeStyle = h.hit ? '#22c55e' : '#fb923c';
    ctx.lineWidth = 10;
    ctx.shadowColor = h.hit ? '#4ade80' : '#f97316';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(h.x, h.y, 18, h.r, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Golden stars
  for (const st of s.stars) {
    if (st.collected) continue;
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', st.x, st.y);
    ctx.restore();
  }

  // Particles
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

  // Stunt motorcycle & rider!
  const b = s.bike;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);

  // Tires
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-18, 12, 12, 0, Math.PI * 2);
  ctx.arc(18, 12, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bright red/cyan stunt bike frame
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-20, -4, 40, 13, 6);
  ctx.fill();
  ctx.stroke();

  // Front fairing & headlight
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(10, -14);
  ctx.lineTo(26, -2);
  ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();

  // Rider torso + helmet
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-6, -22, 14, 18);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(2, -28, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(4, -31, 7, 5); // visor

  ctx.restore();

  // Stunt pop-up text
  for (const p of s.popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.dur);
    ctx.font = '900 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(p.text, p.x + 2, p.y + 2);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  }

  ctx.restore();

  // Top HUD bar
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 230, 14, 460, 38, 18);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.font = '800 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🏍️ STUNT ARENA  •  SCORE: ${s.score}  •  D/→ Gas  •  A/← Backflip  •  W/↑ Jump`, width * 0.5, 33);
  ctx.restore();

  // Big clickable on-screen stunt buttons at bottom (works even without keyboard focus!)
  s.buttons = [];
  const touch = s.touch || {};
  const bDefs = [
    { key: 'left', label: '◀ BACK / FLIP', color: '#38bdf8' },
    { key: 'up', label: '▲ JUMP', color: '#facc15' },
    { key: 'right', label: '▶ GAS / GO', color: '#22c55e' },
    { key: 'boost', label: '🔥 TURBO', color: '#fb923c' },
  ];
  const bw = 136;
  const bh = 46;
  const gap = 12;
  let bx = width * 0.5 - (bDefs.length * bw + (bDefs.length - 1) * gap) * 0.5;
  const by = height - 62;
  for (const d of bDefs) {
    const active = Boolean(touch[d.key]);
    ctx.save();
    ctx.fillStyle = active ? d.color : 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? '#0f172a' : '#f8fafc';
    ctx.font = '800 13px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.label, bx + bw * 0.5, by + bh * 0.5);
    ctx.restore();
    s.buttons.push({ x: bx, y: by, w: bw, h: bh, key: d.key });
    bx += bw + gap;
  }
}
