import { audio } from '../../shared/audio.js';
import { spawnBurst } from '../../shared/effects.js';

/**
 * Two-Player Lion Hunting Game on a Sunset Pink Savanna!
 * - Gold Lion (WASD) vs. Hot-Pink Lion (Arrow Keys)
 * - Hunt scurrying sheep, pigs, cows, and chickens for points!
 * - Click/tap anywhere to spawn extra prey animals.
 */
export function createLionsState() {
  const s = {
    rect: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight },
    lions: [],
    prey: [],
    keys: new Set(),
    popTexts: [],
    spawnTimer: 1.5,
  };
  resetLions(s);
  return s;
}

export function resetLions(s) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  s.rect = { x: 0, y: 0, w, h };
  s.popTexts = [];
  s.spawnTimer = 1.6;

  s.lions = [
    { id: 'gold', name: 'GOLD', ctrl: 'wasd', x: w * 0.3, y: h * 0.55, facing: 1, body: '#f59e0b', mane: '#78350f', score: 0, nom: 0, hop: 0 },
    { id: 'pink', name: 'PINK', ctrl: 'arrows', x: w * 0.7, y: h * 0.55, facing: -1, body: '#ff4fa3', mane: '#9e1359', score: 0, nom: 0, hop: 0 },
  ];

  s.prey = [];
  for (let i = 0; i < 14; i++) {
    spawnPrey(s);
  }
}

export function resizeLions(s) {
  s.rect = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
}

function spawnPrey(s, x = null, y = null) {
  const { w, h } = s.rect;
  const types = ['sheep', 'pig', 'cow', 'chicken'];
  const type = types[Math.floor(Math.random() * types.length)];
  const ang = Math.random() * Math.PI * 2;
  s.prey.push({
    type,
    x: x ?? (60 + Math.random() * Math.max(200, w - 120)),
    y: y ?? (Math.max(120, h * 0.32) + Math.random() * Math.max(120, h * 0.58)),
    vx: Math.cos(ang) * 70,
    vy: Math.sin(ang) * 70,
    dir: Math.cos(ang) >= 0 ? 1 : -1,
    speed: type === 'chicken' ? 120 : type === 'sheep' ? 105 : 90,
    turnTimer: 1 + Math.random() * 2.5,
    hop: Math.random() * Math.PI * 2,
  });
}

export function setupLionsInput(canvas, state) {
  function onDown(e) {
    if (state.mode !== 'lions' || !state.lions) return;
    audio.unlock();
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (state.lions.prey.length < 30) {
      spawnPrey(state.lions, x, y);
      spawnBurst(state.effects, x, y, '#fce7f3', 8);
      audio.playBounce(500, 0, 'top');
    }
  }
  canvas.addEventListener('pointerdown', onDown);
}

export function updateLions(s, effects, dt) {
  const { w, h } = s.rect;
  const keys = s.keys || new Set();

  for (let i = s.popTexts.length - 1; i >= 0; i--) {
    s.popTexts[i].age += dt;
    s.popTexts[i].y -= 40 * dt;
    if (s.popTexts[i].age >= s.popTexts[i].duration) s.popTexts.splice(i, 1);
  }

  s.spawnTimer -= dt;
  if (s.spawnTimer <= 0 && s.prey.length < 18) {
    spawnPrey(s);
    s.spawnTimer = 1.6;
  }

  // Move both playable lions
  const lionSpeed = 320;
  for (const l of s.lions) {
    if (l.nom > 0) l.nom = Math.max(0, l.nom - dt);
    let dx = 0;
    let dy = 0;
    if (l.ctrl === 'wasd') {
      if (keys.has('a')) dx -= 1;
      if (keys.has('d')) dx += 1;
      if (keys.has('w')) dy -= 1;
      if (keys.has('s')) dy += 1;
    } else {
      if (keys.has('arrowleft')) dx -= 1;
      if (keys.has('arrowright')) dx += 1;
      if (keys.has('arrowup')) dy -= 1;
      if (keys.has('arrowdown')) dy += 1;
    }
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      l.x += (dx / len) * lionSpeed * dt;
      l.y += (dy / len) * lionSpeed * dt;
      if (dx !== 0) l.facing = dx > 0 ? 1 : -1;
      l.hop += dt * 14;
    } else if (s.prey.length > 0) {
      // Auto-prowl & chase the closest animal whenever nobody is pressing keys!
      let nearest = s.prey[0];
      let best = Infinity;
      for (const p of s.prey) {
        const d = Math.hypot(p.x - l.x, p.y - l.y);
        if (d < best) {
          best = d;
          nearest = p;
        }
      }
      const pdx = nearest.x - l.x;
      const pdy = nearest.y - l.y;
      const plen = Math.hypot(pdx, pdy) || 1;
      l.x += (pdx / plen) * 185 * dt;
      l.y += (pdy / plen) * 185 * dt;
      if (Math.abs(pdx) > 4) l.facing = pdx > 0 ? 1 : -1;
      l.hop += dt * 11;
    }
    l.x = Math.max(36, Math.min(w - 36, l.x));
    l.y = Math.max(96, Math.min(h - 32, l.y));
  }

  // Update scurrying prey & check lion catches!
  for (let i = s.prey.length - 1; i >= 0; i--) {
    const p = s.prey[i];
    p.hop += dt * 9;
    p.turnTimer -= dt;

    // Flee if a lion gets close!
    let fleeX = 0;
    let fleeY = 0;
    for (const l of s.lions) {
      const dx = p.x - l.x;
      const dy = p.y - l.y;
      const d = Math.hypot(dx, dy);
      if (d < 170 && d > 0.1) {
        fleeX += dx / d;
        fleeY += dy / d;
      }
    }

    if (fleeX !== 0 || fleeY !== 0) {
      const fl = Math.hypot(fleeX, fleeY) || 1;
      p.vx = (fleeX / fl) * p.speed * 1.45;
      p.vy = (fleeY / fl) * p.speed * 1.45;
    } else if (p.turnTimer <= 0) {
      p.turnTimer = 1 + Math.random() * 2.5;
      const ang = Math.random() * Math.PI * 2;
      p.vx = Math.cos(ang) * p.speed * 0.7;
      p.vy = Math.sin(ang) * p.speed * 0.7;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.vx !== 0) p.dir = p.vx > 0 ? 1 : -1;

    if (p.x < 30 || p.x > w - 30) { p.vx = -p.vx; p.x = Math.max(30, Math.min(w - 30, p.x)); }
    if (p.y < 100 || p.y > h - 28) { p.vy = -p.vy; p.y = Math.max(100, Math.min(h - 28, p.y)); }

    // Check catch!
    for (const l of s.lions) {
      if (Math.hypot(p.x - l.x, p.y - l.y) < 38) {
        l.score += 1;
        l.nom = 0.85;
        spawnBurst(effects, p.x, p.y, l.body, 14);
        audio.playCrack(1);
        s.popTexts.push({ x: p.x, y: p.y - 24, text: 'NOM! +1', color: '#fef08a', age: 0, duration: 0.75 });
        s.prey.splice(i, 1);
        break;
      }
    }
  }
}

export function renderLions(ctx, width, height, box, s, effects) {
  // HALF GREEN, HALF PINK Sunset Savanna so EVERYBODY wins!
  const leftSky = ctx.createLinearGradient(0, 0, 0, height);
  leftSky.addColorStop(0, '#065f46');
  leftSky.addColorStop(0.45, '#34d399');
  leftSky.addColorStop(0.46, '#16a34a');
  leftSky.addColorStop(1, '#14532d');
  ctx.fillStyle = leftSky;
  ctx.fillRect(0, 0, width * 0.5, height);

  const rightSky = ctx.createLinearGradient(0, 0, 0, height);
  rightSky.addColorStop(0, '#be185d');
  rightSky.addColorStop(0.45, '#f9a8d4');
  rightSky.addColorStop(0.46, '#ec4899');
  rightSky.addColorStop(1, '#831843');
  ctx.fillStyle = rightSky;
  ctx.fillRect(width * 0.5, 0, width * 0.5, height);

  // Soft glowing blend seam down the middle
  const seam = ctx.createLinearGradient(width * 0.5 - 40, 0, width * 0.5 + 40, 0);
  seam.addColorStop(0, 'rgba(52, 211, 153, 0)');
  seam.addColorStop(0.5, 'rgba(255, 255, 255, 0.25)');
  seam.addColorStop(1, 'rgba(249, 168, 212, 0)');
  ctx.fillStyle = seam;
  ctx.fillRect(width * 0.5 - 40, 0, 80, height);

  // Glowing pink sunset sun
  ctx.save();
  ctx.shadowColor = '#fce7f3';
  ctx.shadowBlur = 40;
  ctx.fillStyle = '#fdf2f8';
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.34, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Particles
  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.fillStyle = pt.color || '#fef08a';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius || 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Prey animals
  for (const p of s.prey) {
    drawPrey(ctx, p);
  }

  // Playable lions
  for (const l of s.lions) {
    drawLion(ctx, l);
  }

  // Top Scoreboard
  ctx.save();
  ctx.fillStyle = 'rgba(45, 10, 32, 0.85)';
  ctx.strokeStyle = 'rgba(255, 200, 230, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 170, 10, 340, 44, 22);
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 20px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`GOLD ${s.lions[0].score}`, width * 0.5 - 82, 33);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('—', width * 0.5, 33);
  ctx.fillStyle = '#ff99cc';
  ctx.fillText(`PINK ${s.lions[1].score}`, width * 0.5 + 82, 33);

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(255, 235, 245, 0.82)';
  ctx.fillText('WASD = Gold Lion · ARROWS = Pink Lion · Tap grass to add animals!', width * 0.5, 68);
  ctx.restore();

  for (const pt of s.popTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.font = '900 24px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = pt.color;
    ctx.fillText(pt.text, pt.x, pt.y);
    ctx.restore();
  }
}

function drawLion(ctx, l) {
  ctx.save();
  const hop = Math.abs(Math.sin(l.hop)) * 4;
  ctx.translate(l.x, l.y - hop);
  ctx.scale(l.facing * 1.25, 1.25);

  // Legs
  ctx.fillStyle = l.mane;
  ctx.fillRect(-15, 8, 6, 8);
  ctx.fillRect(8, 8, 6, 8);

  // Tail
  ctx.strokeStyle = l.body;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(-28, -10, -24, -18);
  ctx.stroke();

  // Body
  ctx.fillStyle = l.body;
  ctx.beginPath();
  ctx.roundRect(-19, -12, 36, 22, 8);
  ctx.fill();

  // Fluffy Mane
  ctx.fillStyle = l.mane;
  ctx.beginPath();
  ctx.arc(14, -10, 16, 0, Math.PI * 2);
  ctx.fill();

  // Face
  ctx.fillStyle = l.body;
  ctx.beginPath();
  ctx.arc(16, -9, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(20, -11, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Unflipped clear control label
  ctx.save();
  ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(l.nom > 0 ? 'NOM!' : l.ctrl.toUpperCase(), l.x, l.y - 44);
  ctx.restore();
}

function drawPrey(ctx, p) {
  ctx.save();
  const hop = Math.abs(Math.sin(p.hop)) * 3;
  ctx.translate(p.x, p.y - hop);
  ctx.scale(p.dir, 1);

  if (p.type === 'sheep') {
    ctx.fillStyle = '#fdf2f8';
    ctx.beginPath();
    ctx.roundRect(-14, -10, 28, 18, 7);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(10, -10, 10, 10);
  } else if (p.type === 'pig') {
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.roundRect(-14, -10, 28, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#db2777';
    ctx.fillRect(12, -5, 5, 5);
  } else if (p.type === 'cow') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-16, -12, 32, 18);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-8, -10, 9, 8);
    ctx.fillRect(12, -14, 10, 12);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(7, -6, 6, 4);
  }
  ctx.restore();
}
