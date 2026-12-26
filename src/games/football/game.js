import { audio } from '../../shared/audio.js';
import { spawnBurst } from '../../shared/effects.js';

/**
 * Top-down 11-on-11 American Football Field!
 * Red QB on WASD, Blue Captain on Arrow Keys, plus 10 AI teammates on each side,
 * drag-and-throw football passes, and end-zone TOUCHDOWN celebrations!
 */
export function createFootballState(box) {
  const fb = {
    field: computeField(box),
    players: [],
    ball: null,
    keys: new Set(),
    scores: { red: 0, blue: 0 },
    draggedBall: false,
    samples: [],
    tdCooldown: 0,
    popTexts: [],
  };
  resetFootball(fb, box, true);
  return fb;
}

export function computeField(box) {
  // Full-screen edge-to-edge giant stadium!
  const rect = {
    x: 0,
    y: 0,
    w: window.innerWidth,
    h: window.innerHeight,
  };
  rect.cx = rect.w * 0.5;
  rect.cy = rect.h * 0.5;

  const ezW = rect.w * 0.08;
  const playX = rect.x + ezW;
  const playW = rect.w - ezW * 2;
  return { rect, ezW, playX, playW };
}

function buildTeam(field, team) {
  const { rect, playX, playW } = field;
  const dir = team === 'red' ? 1 : -1;
  const baseColor = team === 'red' ? '#ef4444' : '#3b82f6';
  const darkColor = team === 'red' ? '#991b1b' : '#1e3a8a';

  // Classic 11-player spread formation (x ratio relative to own half)
  const coords = [
    // Line (5)
    { xr: 0.44, yr: 0.30, role: 'lineman' },
    { xr: 0.44, yr: 0.40, role: 'lineman' },
    { xr: 0.44, yr: 0.50, role: 'lineman' },
    { xr: 0.44, yr: 0.60, role: 'lineman' },
    { xr: 0.44, yr: 0.70, role: 'lineman' },
    // QB (#1 human-controlled!)
    { xr: 0.30, yr: 0.50, role: 'qb', isHuman: true },
    // RB
    { xr: 0.22, yr: 0.42, role: 'rb' },
    // WRs / DBs (4)
    { xr: 0.39, yr: 0.14, role: 'wr' },
    { xr: 0.39, yr: 0.86, role: 'wr' },
    { xr: 0.20, yr: 0.24, role: 'wr' },
    { xr: 0.20, yr: 0.76, role: 'wr' },
  ];

  return coords.map((c, idx) => {
    const relX = team === 'red' ? c.xr : 1 - c.xr;
    return {
      team,
      num: c.isHuman ? 1 : idx + 1,
      role: c.role,
      isHuman: Boolean(c.isHuman),
      color: baseColor,
      dark: darkColor,
      x: playX + relX * playW,
      y: rect.y + c.yr * rect.h,
      vx: 0,
      vy: 0,
      facing: dir,
      radius: 16,
      speed: c.isHuman ? 285 : c.role === 'wr' ? 190 : c.role === 'rb' ? 180 : 145,
      homeX: playX + relX * playW,
      homeY: rect.y + c.yr * rect.h,
    };
  });
}

export function resetFootball(fb, box, resetScores = false, startTeam = 'blue') {
  fb.field = computeField(box);
  const { rect } = fb.field;
  if (resetScores) {
    fb.scores.red = 0;
    fb.scores.blue = 0;
  }

  fb.players = [
    ...buildTeam(fb.field, 'red'),
    ...buildTeam(fb.field, 'blue'),
  ];

  const qb = fb.players.find((p) => p.team === startTeam && p.isHuman) || fb.players[0];
  fb.ball = {
    x: qb ? qb.x + qb.facing * 16 : rect.cx,
    y: qb ? qb.y : rect.cy,
    vx: 0,
    vy: 0,
    angle: 0,
    carrier: qb || null,
    pickupCooldown: 0.7,
  };
  fb.draggedBall = false;
  fb.samples = [];
  fb.tdCooldown = 0;
  fb.popTexts = [];
}

export function resizeFootball(fb, box) {
  const oldRect = fb.field.rect;
  fb.field = computeField(box);
  const { rect } = fb.field;

  for (const p of fb.players) {
    const rx = oldRect.w > 0 ? (p.x - oldRect.x) / oldRect.w : 0.5;
    const ry = oldRect.h > 0 ? (p.y - oldRect.y) / oldRect.h : 0.5;
    p.x = rect.x + rx * rect.w;
    p.y = rect.y + ry * rect.h;
  }
  if (fb.ball) {
    const rx = oldRect.w > 0 ? (fb.ball.x - oldRect.x) / oldRect.w : 0.5;
    const ry = oldRect.h > 0 ? (fb.ball.y - oldRect.y) / oldRect.h : 0.5;
    fb.ball.x = rect.x + rx * rect.w;
    fb.ball.y = rect.y + ry * rect.h;
  }
}

export function setupFootballInput(canvas, state) {
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    if (state.mode !== 'football' || !state.football) return;
    audio.unlock();
    const fb = state.football;
    const pt = getPos(e);
    if (!fb.ball) return;
    if (Math.hypot(pt.x - fb.ball.x, pt.y - fb.ball.y) <= 28) {
      e.preventDefault();
      fb.draggedBall = true;
      fb.ball.carrier = null;
      fb.ball.vx = 0;
      fb.ball.vy = 0;
      fb.samples = [{ x: pt.x, y: pt.y, t: performance.now() }];
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(e.pointerId);
    }
  }

  function onMove(e) {
    if (state.mode !== 'football' || !state.football) return;
    const fb = state.football;
    const pt = getPos(e);
    if (fb.draggedBall && fb.ball) {
      e.preventDefault();
      const { rect } = fb.field;
      fb.ball.x = Math.max(rect.x + 12, Math.min(rect.x + rect.w - 12, pt.x));
      fb.ball.y = Math.max(rect.y + 12, Math.min(rect.y + rect.h - 12, pt.y));
      fb.samples.push({ x: fb.ball.x, y: fb.ball.y, t: performance.now() });
      if (fb.samples.length > 6) fb.samples.shift();
      return;
    }
    const hover = fb.ball && Math.hypot(pt.x - fb.ball.x, pt.y - fb.ball.y) <= 24;
    canvas.classList.toggle('is-hovering', Boolean(hover));
  }

  function onUp() {
    if (state.mode !== 'football' || !state.football) return;
    const fb = state.football;
    if (!fb.draggedBall || !fb.ball) return;
    const now = performance.now();
    const recent = fb.samples.filter((s) => now - s.t <= 120);
    if (recent.length >= 2) {
      const f = recent[0];
      const l = recent[recent.length - 1];
      const dtSec = Math.max(0.012, (l.t - f.t) / 1000);
      let vx = ((l.x - f.x) / dtSec) * 1.1;
      let vy = ((l.y - f.y) / dtSec) * 1.1;
      const spd = Math.hypot(vx, vy);
      if (spd > 900) {
        vx = (vx / spd) * 900;
        vy = (vy / spd) * 900;
      }
      fb.ball.vx = vx;
      fb.ball.vy = vy;
      if (spd > 20) fb.ball.angle = Math.atan2(vy, vx);
      fb.ball.pickupCooldown = 0.28;
    }
    fb.draggedBall = false;
    fb.samples = [];
    canvas.classList.remove('is-dragging');
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('lostpointercapture', onUp);
}

export function updateFootball(fb, effects, dt) {
  const { rect, playX, playW } = fb.field;
  const ball = fb.ball;
  const keys = fb.keys || new Set();

  if (fb.tdCooldown > 0) {
    fb.tdCooldown -= dt;
    if (fb.tdCooldown <= 0) {
      resetFootball(fb, { left: rect.x, top: rect.y, width: rect.w, height: rect.h }, false, fb.nextKickoffTeam || 'blue');
    }
    return;
  }

  for (let i = fb.popTexts.length - 1; i >= 0; i--) {
    fb.popTexts[i].age += dt;
    fb.popTexts[i].y -= 38 * dt;
    if (fb.popTexts[i].age >= fb.popTexts[i].duration) fb.popTexts.splice(i, 1);
  }

  if (ball.pickupCooldown > 0) ball.pickupCooldown -= dt;

  // Update all 22 players (11 Red + 11 Blue)
  for (let i = 0; i < fb.players.length; i++) {
    const p = fb.players[i];
    let tx = 0;
    let ty = 0;

    if (p.isHuman && p.team === 'red') {
      if (keys.has('a')) tx -= 1;
      if (keys.has('d')) tx += 1;
      if (keys.has('w')) ty -= 1;
      if (keys.has('s')) ty += 1;
    } else if (p.isHuman && p.team === 'blue') {
      if (keys.has('arrowleft')) tx -= 1;
      if (keys.has('arrowright')) tx += 1;
      if (keys.has('arrowup')) ty -= 1;
      if (keys.has('arrowdown')) ty += 1;
    } else {
      // Autonomous teammates: carry to rival end zone, or pursue the ball!
      if (ball.carrier === p) {
        const goalX = p.team === 'red' ? playX + playW + 30 : playX - 30;
        tx = goalX - p.x;
        ty = rect.cy - p.y + Math.sin(performance.now() * 0.004 + p.num) * 40;
      } else {
        tx = ball.x - p.x + (p.role === 'wr' ? (p.team === 'red' ? 30 : -30) : 0);
        ty = ball.y - p.y + (p.num - 6) * 14;
      }
    }

    // Crisp keyboard spiral passing! (Red: E / Q, Blue: Shift / Enter)
    const wantPass =
      (p.isHuman && p.team === 'red' && (keys.has('e') || keys.has('q'))) ||
      (p.isHuman && p.team === 'blue' && (keys.has('shift') || keys.has('enter')));
    if (wantPass && ball.carrier === p && ball.pickupCooldown <= 0) {
      const targetDir = p.team === 'red' ? 1 : -1;
      const mates = fb.players.filter((m) => m.team === p.team && m !== p);
      // Prefer teammates downfield!
      mates.sort((a, b) => {
        const aAhead = (a.x - p.x) * targetDir > 0 ? 0 : 1000;
        const bAhead = (b.x - p.x) * targetDir > 0 ? 0 : 1000;
        return (aAhead + Math.hypot(a.x - p.x, a.y - p.y)) - (bAhead + Math.hypot(b.x - p.x, b.y - p.y));
      });
      const receiver = mates[0];
      ball.carrier = null;
      ball.pickupCooldown = 0.25;
      if (receiver) {
        const dx = receiver.x - p.x;
        const dy = receiver.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        ball.vx = (dx / d) * 560;
        ball.vy = (dy / d) * 560;
        ball.angle = Math.atan2(dy, dx);
      } else {
        ball.vx = targetDir * 560;
        ball.vy = 0;
        ball.angle = targetDir > 0 ? 0 : Math.PI;
      }
      audio.playBounce(440, (p.x - rect.cx) / (rect.w * 0.5), 'top');
    }

    const len = Math.hypot(tx, ty);
    if (len > (p.isHuman ? 0 : 8)) {
      p.vx = (tx / len) * p.speed;
      p.vy = (ty / len) * p.speed;
      p.facing = p.vx >= 0 ? 1 : -1;
    } else {
      p.vx = 0;
      p.vy = 0;
    }

    p.x = Math.max(rect.x + p.radius, Math.min(rect.x + rect.w - p.radius, p.x + p.vx * dt));
    p.y = Math.max(rect.y + p.radius, Math.min(rect.y + rect.h - p.radius, p.y + p.vy * dt));

    // Pick up / tackle the football!
    if (!fb.draggedBall && ball.pickupCooldown <= 0 && ball.carrier !== p) {
      const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
      if (dist <= p.radius + 13) {
        if (ball.carrier && ball.carrier.team !== p.team) {
          // Tackle turnover!
          spawnBurst(effects, ball.x, ball.y, '#fef08a', 10);
          audio.playBounce(380, 0, 'wall');
        }
        ball.carrier = p;
        ball.pickupCooldown = 0.45;
      }
    }
  }

  // Gentle player-player separation so all 22 players stay clearly visible!
  for (let i = 0; i < fb.players.length; i++) {
    for (let j = i + 1; j < fb.players.length; j++) {
      const a = fb.players[i];
      const b = fb.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minD = a.radius + b.radius + 2;
      if (dist > 0.01 && dist < minD) {
        const push = (minD - dist) * 0.45;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // Update football motion
  if (!fb.draggedBall) {
    if (ball.carrier) {
      ball.x = ball.carrier.x + ball.carrier.facing * 12;
      ball.y = ball.carrier.y;
      ball.angle = ball.carrier.facing > 0 ? 0.3 : Math.PI - 0.3;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vx *= Math.pow(0.95, dt * 60);
      ball.vy *= Math.pow(0.95, dt * 60);
      if (ball.x < rect.x + 12 || ball.x > rect.x + rect.w - 12) {
        ball.vx = -ball.vx * 0.65;
        ball.x = Math.max(rect.x + 12, Math.min(rect.x + rect.w - 12, ball.x));
      }
      if (ball.y < rect.y + 12 || ball.y > rect.y + rect.h - 12) {
        ball.vy = -ball.vy * 0.65;
        ball.y = Math.max(rect.y + 12, Math.min(rect.y + rect.h - 12, ball.y));
      }
    }
  }

  // Touchdown detection!
  if (ball.x >= playX + playW) {
    fb.scores.red += 6;
    fb.nextKickoffTeam = 'blue';
    fb.tdCooldown = 1.6;
    spawnBurst(effects, ball.x, ball.y, '#ef4444', 36);
    spawnBurst(effects, ball.x, ball.y, '#ffd166', 24);
    audio.playWhistle();
    audio.playWinner();
    fb.popTexts.push({ x: rect.cx, y: rect.cy, text: 'RED TOUCHDOWN! +6', color: '#fca5a5', age: 0, duration: 1.5 });
  } else if (ball.x <= playX) {
    fb.scores.blue += 6;
    fb.nextKickoffTeam = 'red';
    fb.tdCooldown = 1.6;
    spawnBurst(effects, ball.x, ball.y, '#3b82f6', 36);
    spawnBurst(effects, ball.x, ball.y, '#ffd166', 24);
    audio.playWhistle();
    audio.playWinner();
    fb.popTexts.push({ x: rect.cx, y: rect.cy, text: 'BLUE TOUCHDOWN! +6', color: '#93c5fd', age: 0, duration: 1.5 });
  }
}

export function renderFootball(ctx, width, height, box, fb, effects) {
  const { rect, ezW, playX, playW } = fb.field;

  // 1. Dark stadium backdrop
  const bg = ctx.createRadialGradient(box.cx, box.cy, 80, box.cx, box.cy, Math.max(width, height) * 0.8);
  bg.addColorStop(0, '#0f2238');
  bg.addColorStop(1, '#060c18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Striped green turf
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
  ctx.clip();

  const stripes = 10;
  const sw = playW / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#166534' : '#15803d';
    ctx.fillRect(playX + i * sw, rect.y, sw + 1, rect.h);
  }

  // Painted End Zones
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(rect.x, rect.y, ezW, rect.h);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(playX + playW, rect.y, ezW, rect.h);

  // End zone vertical text
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.font = '900 28px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(rect.x + ezW * 0.5, rect.cy);
  ctx.rotate(-Math.PI * 0.5);
  ctx.fillText('BLUE GOAL', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.font = '900 28px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(playX + playW + ezW * 0.5, rect.cy);
  ctx.rotate(Math.PI * 0.5);
  ctx.fillText('RED GOAL', 0, 0);
  ctx.restore();

  // Crisp white yard lines & numbers
  const labels = ['', '10', '20', '30', '40', '50', '40', '30', '20', '10', ''];
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= stripes; i++) {
    const lx = playX + i * sw;
    ctx.beginPath();
    ctx.moveTo(lx, rect.y);
    ctx.lineTo(lx, rect.y + rect.h);
    ctx.stroke();
    if (labels[i]) {
      ctx.fillText(labels[i], lx, rect.y + 30);
      ctx.fillText(labels[i], lx, rect.y + rect.h - 30);
    }
  }

  // Particles
  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    const alpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color || '#ffd166';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius || 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw all 22 football players!
  for (const p of fb.players) {
    drawFootballPlayer(ctx, p);
  }

  // Draw brown leather football with white laces
  if (fb.ball) {
    drawFootball(ctx, fb.ball);
  }

  // Top-center scoreboard
  ctx.save();
  ctx.fillStyle = 'rgba(10, 20, 40, 0.85)';
  ctx.beginPath();
  ctx.roundRect(rect.cx - 125, rect.y + 10, 250, 40, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '800 18px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f87171';
  ctx.fillText(`RED ${fb.scores.red}`, rect.cx - 58, rect.y + 31);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('—', rect.cx, rect.y + 31);
  ctx.fillStyle = '#60a5fa';
  ctx.fillText(`${fb.scores.blue} BLU`, rect.cx + 58, rect.y + 31);
  ctx.restore();

  // Touchdown pop text
  for (const pt of fb.popTexts) {
    ctx.save();
    ctx.font = '900 40px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 7;
    ctx.strokeText(pt.text, pt.x, pt.y);
    ctx.fillStyle = pt.color;
    ctx.fillText(pt.text, pt.x, pt.y);
    ctx.restore();
  }

  ctx.restore();

  // White stadium sideline border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
}

function drawFootballPlayer(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1.15, 1.15);

  // Bright glowing ring + label on the two human captains!
  if (p.isHuman) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '800 9px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(p.team === 'red' ? 'WASD' : 'ARROWS', 0, -22);
  }

  // Legs
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 9);
  ctx.lineTo(-6, 18);
  ctx.moveTo(4, 9);
  ctx.lineTo(6, 18);
  ctx.stroke();

  // Cleats
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(-6, 19, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(6, 19, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms
  ctx.strokeStyle = '#f5c6a5';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.lineTo(-13, 6);
  ctx.moveTo(9, -2);
  ctx.lineTo(13, 6);
  ctx.stroke();

  // Football jersey torso
  ctx.fillStyle = p.color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-9, -6, 18, 17, 5);
  ctx.fill();
  ctx.stroke();

  // Jersey number
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 9px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 3);

  // Face
  ctx.fillStyle = '#f5c6a5';
  ctx.beginPath();
  ctx.arc(0, -12, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Helmet dome
  ctx.fillStyle = p.color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -13, 8, Math.PI * 0.9, Math.PI * 2.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Facemask bar
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(p.facing * 2, -10);
  ctx.lineTo(p.facing * 8, -10);
  ctx.moveTo(p.facing * 2, -7.5);
  ctx.lineTo(p.facing * 7.5, -7.5);
  ctx.stroke();

  ctx.restore();
}

function drawFootball(ctx, ball) {
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.angle);

  ctx.fillStyle = '#7c2d12';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // White laces
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(4, 0);
  for (let lx = -3; lx <= 3; lx += 2) {
    ctx.moveTo(lx, -2.5);
    ctx.lineTo(lx, 2.5);
  }
  ctx.stroke();

  ctx.restore();
}
