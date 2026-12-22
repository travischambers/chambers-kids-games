import { audio } from './audio.js';
import { spawnBurst } from './effects.js';

/**
 * Interactive Basketball Court mode with swishy hoops, arcing gravity,
 * 2-pointer & 3-pointer scoring, and drag-and-throw shooting!
 */
export function createBasketballState(box) {
  const bball = {
    court: computeCourt(box),
    ball: null,
    players: [],
    keys: new Set(),
    scores: { left: 0, right: 0 },
    dragging: false,
    samples: [],
    swishCooldown: 0,
    lastBounceMs: 0,
    shotStartX: box.cx,
    popTexts: [],
  };
  resetBasketball(bball, box, true);
  return bball;
}

export function computeCourt(box) {
  const padX = Math.max(16, box.width * 0.03);
  const padY = Math.max(16, box.height * 0.04);
  const rect = {
    x: box.left + padX,
    y: box.top + padY,
    w: box.width - padX * 2,
    h: box.height - padY * 2,
  };
  rect.cx = rect.x + rect.w * 0.5;
  rect.cy = rect.y + rect.h * 0.5;

  const rimRadius = Math.max(24, Math.min(34, rect.h * 0.06));
  const rimY = rect.y + rect.h * 0.44;
  const hoopOffset = Math.max(66, Math.min(92, rect.w * 0.075));
  const threePtRadius = Math.min(rect.h * 0.44, rect.w * 0.25);

  const leftHoop = {
    boardX: rect.x + hoopOffset - rimRadius * 1.65,
    boardTop: rimY - 58,
    boardBottom: rimY + 26,
    rimX: rect.x + hoopOffset,
    rimY,
    rimRadius,
  };

  const rightHoop = {
    boardX: rect.x + rect.w - hoopOffset + rimRadius * 1.65,
    boardTop: rimY - 58,
    boardBottom: rimY + 26,
    rimX: rect.x + rect.w - hoopOffset,
    rimY,
    rimRadius,
  };

  return { rect, leftHoop, rightHoop, threePtRadius };
}

export function resetBasketball(bball, box, resetScores = false) {
  bball.court = computeCourt(box);
  const { rect } = bball.court;
  if (resetScores) {
    bball.scores.left = 0;
    bball.scores.right = 0;
  }
  bball.ball = {
    x: rect.cx,
    y: rect.cy - 40,
    vx: 0,
    vy: -60,
    radius: Math.max(22, Math.min(28, rect.h * 0.048)),
    angle: 0,
    vAngle: 0,
  };
  const floorY = rect.y + rect.h;
  bball.players = [
    {
      id: 'red',
      label: '1',
      color: '#ff3b5c',
      dark: '#9e1030',
      x: rect.x + rect.w * 0.25,
      y: floorY - 38,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      jumpAnim: 0,
      bumpCooldown: 0,
    },
    {
      id: 'blue',
      label: '2',
      color: '#00c2ff',
      dark: '#005b8f',
      x: rect.x + rect.w * 0.75,
      y: floorY - 38,
      vx: 0,
      vy: 0,
      facing: -1,
      onGround: true,
      jumpAnim: 0,
      bumpCooldown: 0,
    },
  ];
  bball.dragging = false;
  bball.samples = [];
  bball.swishCooldown = 0;
  bball.shotStartX = rect.cx;
  bball.popTexts = [];
}

export function resizeBasketball(bball, box) {
  const oldRect = bball.court.rect;
  bball.court = computeCourt(box);
  const { rect } = bball.court;
  if (bball.ball) {
    const rx = oldRect.w > 0 ? (bball.ball.x - oldRect.x) / oldRect.w : 0.5;
    const ry = oldRect.h > 0 ? (bball.ball.y - oldRect.y) / oldRect.h : 0.4;
    bball.ball.x = rect.x + Math.max(0.05, Math.min(0.95, rx)) * rect.w;
    bball.ball.y = rect.y + Math.max(0.05, Math.min(0.95, ry)) * rect.h;
  }
}

export function setupBasketballInput(canvas, state) {
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    if (state.mode !== 'basketball' || !state.basketball) return;
    audio.unlock();
    const bball = state.basketball;
    const pt = getPos(e);
    const ball = bball.ball;
    if (!ball) return;

    const dist = Math.hypot(pt.x - ball.x, pt.y - ball.y);
    if (dist <= ball.radius + 32) {
      e.preventDefault();
      bball.dragging = true;
      bball.shotStartX = ball.x;
      bball.samples = [{ x: pt.x, y: pt.y, t: performance.now() }];
      ball.vx = 0;
      ball.vy = 0;
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(e.pointerId);
    }
  }

  function onMove(e) {
    if (state.mode !== 'basketball' || !state.basketball) return;
    const bball = state.basketball;
    const ball = bball.ball;
    if (!ball) return;
    const pt = getPos(e);

    if (bball.dragging) {
      e.preventDefault();
      const { rect } = bball.court;
      ball.x = Math.max(rect.x + ball.radius, Math.min(rect.x + rect.w - ball.radius, pt.x));
      ball.y = Math.max(rect.y + ball.radius, Math.min(rect.y + rect.h - ball.radius, pt.y));
      bball.samples.push({ x: ball.x, y: ball.y, t: performance.now() });
      if (bball.samples.length > 7) bball.samples.shift();
      return;
    }

    const hover = Math.hypot(pt.x - ball.x, pt.y - ball.y) <= ball.radius + 26;
    canvas.classList.toggle('is-hovering', hover);
  }

  function onUp(e) {
    if (state.mode !== 'basketball' || !state.basketball) return;
    const bball = state.basketball;
    if (!bball.dragging) return;

    const now = performance.now();
    const recent = bball.samples.filter((s) => now - s.t <= 120);
    if (recent.length >= 2) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      const dtSec = Math.max(0.012, (last.t - first.t) / 1000);
      const maxThrow = 1280;
      let vx = ((last.x - first.x) / dtSec) * 1.15;
      let vy = ((last.y - first.y) / dtSec) * 1.15;
      const spd = Math.hypot(vx, vy);
      if (spd > maxThrow) {
        vx = (vx / spd) * maxThrow;
        vy = (vy / spd) * maxThrow;
      }
      bball.ball.vx = vx;
      bball.ball.vy = vy;
      bball.ball.vAngle = vx * 0.012;
      bball.shotStartX = bball.ball.x;
    }

    const floorY = rect.y + rect.h;
  bball.players = [
    {
      id: 'red',
      label: '1',
      color: '#ff3b5c',
      dark: '#9e1030',
      x: rect.x + rect.w * 0.25,
      y: floorY - 38,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      jumpAnim: 0,
      bumpCooldown: 0,
    },
    {
      id: 'blue',
      label: '2',
      color: '#00c2ff',
      dark: '#005b8f',
      x: rect.x + rect.w * 0.75,
      y: floorY - 38,
      vx: 0,
      vy: 0,
      facing: -1,
      onGround: true,
      jumpAnim: 0,
      bumpCooldown: 0,
    },
  ];
  bball.dragging = false;
    bball.samples = [];
    canvas.classList.remove('is-dragging');
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('lostpointercapture', onUp);
}

export function updateBasketball(bball, effects, dt) {
  const { rect, leftHoop, rightHoop, threePtRadius } = bball.court;
  const ball = bball.ball;
  if (!ball) return;

  if (bball.swishCooldown > 0) bball.swishCooldown -= dt;

  // Pop texts
  for (let i = bball.popTexts.length - 1; i >= 0; i--) {
    const pt = bball.popTexts[i];
    pt.age += dt;
    pt.y -= 42 * dt;
    if (pt.age >= pt.duration) bball.popTexts.splice(i, 1);
  }

  // Update the two controllable basketball players!
  const floorY = rect.y + rect.h;
  const moveSpeed = 320;
  const playerGravity = 1150;
  const jumpVel = -540;
  const keys = bball.keys || new Set();

  const ctrls = [
    { left: keys.has('a'), right: keys.has('d'), jump: keys.has('w') },
    { left: keys.has('arrowleft'), right: keys.has('arrowright'), jump: keys.has('arrowup') },
  ];

  for (let i = 0; i < bball.players.length; i++) {
    const p = bball.players[i];
    const c = ctrls[i];
    if (p.bumpCooldown > 0) p.bumpCooldown -= dt;
    if (p.jumpAnim > 0) p.jumpAnim = Math.max(0, p.jumpAnim - dt * 3);

    p.vx = 0;
    if (c.left) {
      p.vx = -moveSpeed;
      p.facing = -1;
    } else if (c.right) {
      p.vx = moveSpeed;
      p.facing = 1;
    }

    if (c.jump && p.onGround) {
      p.vy = jumpVel;
      p.onGround = false;
      p.jumpAnim = 1;
    }

    p.vy += playerGravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.x = Math.max(rect.x + 24, Math.min(rect.x + rect.w - 24, p.x));
    if (p.y >= floorY - 38) {
      p.y = floorY - 38;
      p.vy = 0;
      p.onGround = true;
    }

    // Bump / shoot the basketball when a player touches it!
    if (!bball.dragging && p.bumpCooldown <= 0) {
      const dx = ball.x - p.x;
      const dy = ball.y - (p.y - 6);
      const dist = Math.hypot(dx, dy);
      if (dist <= ball.radius + 26) {
        p.bumpCooldown = 0.22;
        p.jumpAnim = 0.9;
        const shotDir = p.id === 'red' ? 1 : -1;
        ball.vx = p.vx * 0.75 + shotDir * (240 + (Math.random() * 80));
        ball.vy = Math.min(-340, p.vy * 0.65 - 280);
        ball.vAngle = ball.vx * 0.015;
        bball.shotStartX = p.x;
        audio.playBounce(420, (ball.x - rect.cx) / (rect.w * 0.5), 'top');
      }
    }
  }

  if (bball.dragging) return;

  const prevY = ball.y;
  const gravity = 980;
  ball.vy += gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.angle += ball.vAngle * dt;

  // Air drag
  ball.vx *= Math.pow(0.996, dt * 60);

  // Court wall bounces
  let bounced = false;
  let bounceSpeed = 0;

  if (ball.x - ball.radius < rect.x) {
    ball.x = rect.x + ball.radius;
    ball.vx = Math.abs(ball.vx) * 0.8;
    bounced = true;
    bounceSpeed = Math.abs(ball.vx);
  } else if (ball.x + ball.radius > rect.x + rect.w) {
    ball.x = rect.x + rect.w - ball.radius;
    ball.vx = -Math.abs(ball.vx) * 0.8;
    bounced = true;
    bounceSpeed = Math.abs(ball.vx);
  }

  if (ball.y - ball.radius < rect.y) {
    ball.y = rect.y + ball.radius;
    ball.vy = Math.abs(ball.vy) * 0.78;
    bounced = true;
    bounceSpeed = Math.abs(ball.vy);
  } else if (ball.y + ball.radius > rect.y + rect.h) {
    ball.y = rect.y + rect.h - ball.radius;
    ball.vy = -Math.abs(ball.vy) * 0.78;
    if (Math.abs(ball.vy) < 42) ball.vy = 0;
    ball.vx *= 0.96;
    ball.vAngle = ball.vx * 0.015;
    if (Math.abs(ball.vy) > 65) {
      bounced = true;
      bounceSpeed = Math.abs(ball.vy);
    }
  }

  // Backboard collisions
  for (const hoop of [leftHoop, rightHoop]) {
    const withinY = ball.y + ball.radius > hoop.boardTop && ball.y - ball.radius < hoop.boardBottom;
    if (withinY && Math.abs(ball.x - hoop.boardX) < ball.radius + 5) {
      ball.x = ball.x < hoop.boardX ? hoop.boardX - ball.radius - 5 : hoop.boardX + ball.radius + 5;
      ball.vx = -ball.vx * 0.72;
      bounced = true;
      bounceSpeed = Math.abs(ball.vx);
    }
  }

  if (bounced) {
    const nowMs = performance.now();
    if (nowMs - bball.lastBounceMs > 60) {
      bball.lastBounceMs = nowMs;
      audio.playBounce(Math.min(800, bounceSpeed + 120), (ball.x - rect.cx) / (rect.w * 0.5), 'bottom');
    }
  }

  // Detect swish through either hoop (ball falling downward through rim line)
  if (bball.swishCooldown <= 0 && ball.vy > 0 && prevY < leftHoop.rimY && ball.y >= leftHoop.rimY) {
    const checkHoop = (hoop, sideKey, color) => {
      if (Math.abs(ball.x - hoop.rimX) <= hoop.rimRadius + 6) {
        const isThree = Math.abs(bball.shotStartX - hoop.rimX) > threePtRadius;
        const pts = isThree ? 3 : 2;
        bball.scores[sideKey] += pts;
        bball.swishCooldown = 0.75;
        spawnBurst(effects, hoop.rimX, hoop.rimY, color, 28);
        spawnBurst(effects, hoop.rimX, hoop.rimY, '#ffd166', 16);
        audio.playWinner();
        bball.popTexts.push({
          x: hoop.rimX,
          y: hoop.rimY - 30,
          text: isThree ? 'SWISH! +3' : 'SWISH! +2',
          color: '#ffe599',
          age: 0,
          duration: 1.0,
        });
      }
    };
    checkHoop(leftHoop, 'right', '#38bdf8');
    checkHoop(rightHoop, 'left', '#ff4d6d');
  }
}

export function renderBasketball(ctx, width, height, box, bball, effects) {
  const { rect, leftHoop, rightHoop, threePtRadius } = bball.court;

  // 1. Deep navy arena backdrop
  const bg = ctx.createRadialGradient(box.cx, box.cy, 80, box.cx, box.cy, Math.max(width, height) * 0.8);
  bg.addColorStop(0, '#0f1d36');
  bg.addColorStop(1, '#060c18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Warm polished hardwood basketball court
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.clip();

  const floorGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  floorGrad.addColorStop(0, '#c8843f');
  floorGrad.addColorStop(0.5, '#d99852');
  floorGrad.addColorStop(1, '#b87533');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  // Subtle horizontal wood planks
  ctx.strokeStyle = 'rgba(90, 48, 14, 0.14)';
  ctx.lineWidth = 1;
  for (let y = rect.y; y < rect.y + rect.h; y += 26) {
    ctx.beginPath();
    ctx.moveTo(rect.x, y);
    ctx.lineTo(rect.x + rect.w, y);
    ctx.stroke();
  }

  // Painted court lines
  ctx.strokeStyle = 'rgba(255, 252, 245, 0.88)';
  ctx.lineWidth = 3.5;

  // Half-court line & center circle
  ctx.beginPath();
  ctx.moveTo(rect.cx, rect.y);
  ctx.lineTo(rect.cx, rect.y + rect.h);
  ctx.stroke();

  const centerR = Math.min(rect.w, rect.h) * 0.13;
  ctx.fillStyle = 'rgba(18, 42, 82, 0.22)';
  ctx.beginPath();
  ctx.arc(rect.cx, rect.cy, centerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Three-point arcs
  ctx.beginPath();
  ctx.arc(leftHoop.rimX, leftHoop.rimY, threePtRadius, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rightHoop.rimX, rightHoop.rimY, threePtRadius, Math.PI * 0.52, Math.PI * 1.48);
  ctx.stroke();

  // Painted keys on both ends
  const keyW = Math.max(96, rect.w * 0.12);
  const keyH = Math.min(180, rect.h * 0.34);
  ctx.fillStyle = 'rgba(20, 48, 92, 0.28)';
  ctx.fillRect(rect.x, rect.cy - keyH * 0.5, keyW, keyH);
  ctx.strokeRect(rect.x, rect.cy - keyH * 0.5, keyW, keyH);
  ctx.fillRect(rect.x + rect.w - keyW, rect.cy - keyH * 0.5, keyW, keyH);
  ctx.strokeRect(rect.x + rect.w - keyW, rect.cy - keyH * 0.5, keyW, keyH);

  // Subtle floor shadow under the basketball
  if (bball.ball) {
    const floorY = rect.y + rect.h - 4;
    const heightRatio = Math.max(0.25, 1 - (floorY - bball.ball.y) / rect.h);
    ctx.fillStyle = `rgba(35, 18, 4, ${(0.32 * heightRatio).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(bball.ball.x, floorY, bball.ball.radius * (0.55 + 0.55 * heightRatio), 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Particles (confetti swishes!)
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

  // Hoops (backboards, white nets, orange rims)
  drawHoop(ctx, leftHoop, 'left');
  drawHoop(ctx, rightHoop, 'right');

  // Controllable basketball players!
  if (bball.players) {
    for (const p of bball.players) {
      drawPlayer(ctx, p);
    }
  }

  // Basketball
  if (bball.ball) drawBasketball(ctx, bball.ball, bball.dragging);

  // Minimal scoreboard at top center
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10, 20, 40, 0.78)';
  ctx.beginPath();
  ctx.roundRect(rect.cx - 110, rect.y + 12, 220, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillStyle = '#ff6b81';
  ctx.fillText(`RED ${bball.scores.left}`, rect.cx - 52, rect.y + 35);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillText('—', rect.cx, rect.y + 35);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`${bball.scores.right} BLU`, rect.cx + 52, rect.y + 35);

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.fillText('WASD', rect.cx - 52, rect.y + 66);
  ctx.fillText('ARROWS', rect.cx + 52, rect.y + 66);
  ctx.restore();

  // Swish pop texts
  for (const pt of bball.popTexts) {
    const t = pt.age / pt.duration;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.font = '900 30px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(10, 16, 30, 0.9)';
    ctx.lineWidth = 5;
    ctx.strokeText(pt.text, pt.x, pt.y);
    ctx.fillStyle = pt.color;
    ctx.fillText(pt.text, pt.x, pt.y);
    ctx.restore();
  }

  ctx.restore();

  // Outer glowing court boundary
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

function drawHoop(ctx, hoop, side) {
  ctx.save();
  // Support arm from wall
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hoop.boardX, hoop.rimY - 12);
  ctx.lineTo(side === 'left' ? hoop.boardX - 40 : hoop.boardX + 40, hoop.rimY - 12);
  ctx.stroke();

  // Backboard
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hoop.boardX, hoop.boardTop);
  ctx.lineTo(hoop.boardX, hoop.boardBottom);
  ctx.stroke();

  // White net
  const netTopY = hoop.rimY + 2;
  const netBotY = hoop.rimY + 42;
  const rw = hoop.rimRadius;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) {
    const tx = hoop.rimX + (i / 3) * rw * 0.9;
    const bx = hoop.rimX + (i / 3) * rw * 0.55;
    ctx.beginPath();
    ctx.moveTo(tx, netTopY);
    ctx.lineTo(bx, netBotY);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(hoop.rimX - rw * 0.72, netTopY + 18);
  ctx.lineTo(hoop.rimX + rw * 0.72, netTopY + 18);
  ctx.stroke();

  // Glowing orange rim
  ctx.strokeStyle = '#ff5400';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(hoop.rimX - rw, hoop.rimY);
  ctx.lineTo(hoop.rimX + rw, hoop.rimY);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Legs (little running/jumping stance)
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const legSpread = p.onGround ? 8 : 12;
  ctx.beginPath();
  ctx.moveTo(-6, 16);
  ctx.lineTo(-legSpread, 35);
  ctx.moveTo(6, 16);
  ctx.lineTo(legSpread, 35);
  ctx.stroke();

  // Sneakers
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.ellipse(-legSpread, 36, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(legSpread, 36, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms (raised high when jumping or shooting!)
  const armUp = p.jumpAnim > 0.1 || !p.onGround;
  ctx.strokeStyle = '#f5c6a5';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(-22, armUp ? -28 : 8);
  ctx.moveTo(14, -4);
  ctx.lineTo(22, armUp ? -28 : 8);
  ctx.stroke();

  // Jersey torso
  ctx.fillStyle = p.color;
  ctx.strokeStyle = p.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -12, 28, 30, 8);
  ctx.fill();
  ctx.stroke();

  // Jersey number
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.label, 0, 4);

  // Head
  ctx.fillStyle = '#f5c6a5';
  ctx.beginPath();
  ctx.arc(0, -24, 13, 0, Math.PI * 2);
  ctx.fill();

  // Headband
  ctx.fillStyle = p.color;
  ctx.fillRect(-13, -31, 26, 5);

  // Happy eyes looking in facing direction
  const eyeShift = p.facing * 2.5;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-4 + eyeShift, -22, 2, 0, Math.PI * 2);
  ctx.arc(4 + eyeShift, -22, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBasketball(ctx, ball, dragging) {
  const r = ball.radius;
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.angle);

  // Orange dimensional sphere
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#ffae52');
  grad.addColorStop(0.45, '#f96d00');
  grad.addColorStop(1, '#8c3100');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Classic black basketball seams
  ctx.strokeStyle = 'rgba(28, 14, 6, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.75, 0, r * 0.82, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.75, 0, r * 0.82, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  // Outer rim highlight
  ctx.strokeStyle = dragging ? '#fff3b0' : 'rgba(255, 220, 180, 0.35)';
  ctx.lineWidth = dragging ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
