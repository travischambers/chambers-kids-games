import { audio } from './audio.js';
import { spawnBurst } from './effects.js';

/**
 * Interactive 4v4 Basketball Court mode with TWO basketballs,
 * swishy hoops, arcing gravity, 2-pt / 3-pt scoring, AI teammates,
 * and drag-and-shoot throwing!
 */
export function createBasketballState(box) {
  const bball = {
    court: computeCourt(box),
    balls: [],
    players: [],
    keys: new Set(),
    scores: { left: 0, right: 0, ref: 0 },
    draggedBall: null,
    samples: [],
    lastBounceMs: 0,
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
    bball.scores.ref = 0;
  }

  const r = Math.max(24, Math.min(30, rect.h * 0.052));
  bball.balls = [
    {
      x: rect.cx,
      y: rect.cy - 60,
      vx: 0,
      vy: -80,
      radius: r,
      angle: 0,
      vAngle: 0,
      c1: '#ffae52',
      c2: '#f96d00',
      c3: '#8c3100',
      swishCooldown: 0,
      carrierId: null,
      dribblePhase: 0,
      shotStartX: rect.cx,
    },
  ];

  const floorY = rect.y + rect.h;
  const redSpots = [0.26];
  const blueSpots = [0.74];

  bball.players = [
    ...redSpots.map((t, i) => ({
      id: 'red',
      label: String(i + 1),
      isHuman: i === 0, // #1 Red = WASD
      color: '#ff3b5c',
      dark: '#9e1030',
      x: rect.x + rect.w * t,
      y: floorY - 38,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      jumpAnim: 0,
      bumpCooldown: 0,
      aiSpeed: 185 + (i % 3) * 35,
      aiHomeX: rect.x + rect.w * t,
      ballTarget: i % 2,
    })),
    ...blueSpots.map((t, i) => ({
      id: 'blue',
      label: String(i + 1),
      isHuman: i === 0, // #1 Blue = Arrow Keys
      color: '#00c2ff',
      dark: '#005b8f',
      x: rect.x + rect.w * t,
      y: floorY - 38,
      vx: 0,
      vy: 0,
      facing: -1,
      onGround: true,
      jumpAnim: 0,
      bumpCooldown: 0,
      aiSpeed: 185 + (i % 3) * 35,
      aiHomeX: rect.x + rect.w * t,
      ballTarget: (i + 1) % 2,
    })),
  ];

  bball.draggedBall = null;
  bball.samples = [];
  bball.popTexts = [];
}

export function resizeBasketball(bball, box) {
  const oldRect = bball.court.rect;
  bball.court = computeCourt(box);
  const { rect } = bball.court;

  for (const ball of bball.balls) {
    const rx = oldRect.w > 0 ? (ball.x - oldRect.x) / oldRect.w : 0.5;
    const ry = oldRect.h > 0 ? (ball.y - oldRect.y) / oldRect.h : 0.4;
    ball.x = rect.x + Math.max(0.05, Math.min(0.95, rx)) * rect.w;
    ball.y = rect.y + Math.max(0.05, Math.min(0.95, ry)) * rect.h;
  }

  for (const p of bball.players) {
    const rx = oldRect.w > 0 ? (p.x - oldRect.x) / oldRect.w : 0.5;
    p.x = rect.x + Math.max(0.05, Math.min(0.95, rx)) * rect.w;
    p.y = rect.y + rect.h - 38;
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

    const hit = bball.balls.find((b) => Math.hypot(pt.x - b.x, pt.y - b.y) <= b.radius + 32);
    if (hit) {
      e.preventDefault();
      bball.draggedBall = hit;
      hit.shotStartX = hit.x;
      bball.samples = [{ x: pt.x, y: pt.y, t: performance.now() }];
      hit.vx = 0;
      hit.vy = 0;
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(e.pointerId);
    }
  }

  function onMove(e) {
    if (state.mode !== 'basketball' || !state.basketball) return;
    const bball = state.basketball;
    const pt = getPos(e);

    if (bball.draggedBall) {
      e.preventDefault();
      const { rect } = bball.court;
      const ball = bball.draggedBall;
      ball.x = Math.max(rect.x + ball.radius, Math.min(rect.x + rect.w - ball.radius, pt.x));
      ball.y = Math.max(rect.y + ball.radius, Math.min(rect.y + rect.h - ball.radius, pt.y));
      bball.samples.push({ x: ball.x, y: ball.y, t: performance.now() });
      if (bball.samples.length > 7) bball.samples.shift();
      return;
    }

    const hover = bball.balls.some((b) => Math.hypot(pt.x - b.x, pt.y - b.y) <= b.radius + 26);
    canvas.classList.toggle('is-hovering', hover);
  }

  function onUp() {
    if (state.mode !== 'basketball' || !state.basketball) return;
    const bball = state.basketball;
    const ball = bball.draggedBall;
    if (!ball) return;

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
      ball.vx = vx;
      ball.vy = vy;
      ball.vAngle = vx * 0.012;
      ball.shotStartX = ball.x;
    }

    bball.draggedBall = null;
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
  const floorY = rect.y + rect.h;
  const keys = bball.keys || new Set();

  // Lazily initialize talking referee!
  if (!bball.ref) {
    bball.ref = { x: rect.cx, facing: 1, celebrate: 0, sayText: '', sayTimer: 0 };
  }
  const ref = bball.ref;
  if (ref.celebrate > 0) ref.celebrate = Math.max(0, ref.celebrate - dt * 1.4);
  if (ref.sayTimer > 0) ref.sayTimer = Math.max(0, ref.sayTimer - dt);
  const watchBall = bball.balls[0];
  if (ref.bumpCooldown > 0) ref.bumpCooldown -= dt;
  if (watchBall) {
    const targetRefX = Math.max(rect.x + 70, Math.min(rect.x + rect.w - 70, watchBall.x - 10));
    const rdx = targetRefX - ref.x;
    ref.x += rdx * Math.min(1, dt * 4.5);
    if (Math.abs(rdx) > 4) ref.facing = rdx > 0 ? 1 : -1;

    // The colossal Ref plays too — swatting & launching wild shots!
    if (bball.draggedBall !== watchBall && (!ref.bumpCooldown || ref.bumpCooldown <= 0)) {
      const refY = rect.y + rect.h - 190;
      const dist = Math.hypot(watchBall.x - ref.x, watchBall.y - refY);
      if (dist < watchBall.radius + 78) {
        ref.bumpCooldown = 0.7;
        ref.celebrate = 0.9;
        const shotDir = Math.random() < 0.5 ? -1 : 1;
        watchBall.carrierId = null;
        watchBall.vx = shotDir * (290 + Math.random() * 140);
        watchBall.vy = -560 - Math.random() * 120;
        watchBall.vAngle = watchBall.vx * 0.02;
        watchBall.shotStartX = ref.x;
        watchBall.lastShooter = 'ref';
        audio.playWhistle();
        refSay(ref, Math.random() < 0.5 ? 'MY TURN!' : 'REF BLOCK!');
      }
    }
  }

  // Pop texts
  for (let i = bball.popTexts.length - 1; i >= 0; i--) {
    const pt = bball.popTexts[i];
    pt.age += dt;
    pt.y -= 42 * dt;
    if (pt.age >= pt.duration) bball.popTexts.splice(i, 1);
  }

  // Update all 8 basketball players (2 human + 6 lively AI teammates!)
  const humanSpeed = 380;
  const playerGravity = 900;
  const jumpVel = -980;

  for (let i = 0; i < bball.players.length; i++) {
    const p = bball.players[i];
    if (p.bumpCooldown > 0) p.bumpCooldown -= dt;
    if (p.jumpAnim > 0) p.jumpAnim = Math.max(0, p.jumpAnim - dt * 3);

    let wantLeft = false;
    let wantRight = false;
    let wantJump = false;

    if (p.isHuman && p.id === 'red') {
      wantLeft = keys.has('a');
      wantRight = keys.has('d');
      wantJump = keys.has('w');
    } else if (p.isHuman && p.id === 'blue') {
      wantLeft = keys.has('arrowleft');
      wantRight = keys.has('arrowright');
      wantJump = keys.has('arrowup');
    } else {
      // Lively AI teammates chase the ball in spaced-out zones so you can see the whole squad!
      const targetBall = bball.balls[p.ballTarget % bball.balls.length] || bball.balls[0];
      if (targetBall) {
        // Gentle spread offset based on jersey number so robots don't stack on top of each other
        const spreadIdx = Number(p.label) - 5;
        const desiredX = targetBall.x + spreadIdx * 28;
        const dx = desiredX - p.x;
        if (dx < -18) wantLeft = true;
        else if (dx > 18) wantRight = true;
        if (Math.abs(targetBall.x - p.x) < 76 && targetBall.y < p.y - 10 && targetBall.y > p.y - 180 && Math.random() < 0.08) {
          wantJump = true;
        }
      }
    }

    const spd = p.isHuman ? humanSpeed : p.aiSpeed;
    p.vx = 0;
    if (wantLeft) {
      p.vx = -spd;
      p.facing = -1;
    } else if (wantRight) {
      p.vx = spd;
      p.facing = 1;
    }

    const wantPass = (p.isHuman && p.id === 'red' && keys.has('s'))
      || (p.isHuman && p.id === 'blue' && keys.has('arrowdown'));
    if (wantPass && p.bumpCooldown <= 0) {
      for (const ball of bball.balls) {
        if (ball.carrierId === p.id) {
          const other = bball.players.find((pl) => pl.id !== p.id);
          if (other) {
            ball.carrierId = null;
            const dx = other.x - ball.x;
            const dy = (other.y - 16) - ball.y;
            const t = 0.45;
            ball.vx = dx / t;
            ball.vy = (dy - 0.5 * 680 * t * t) / t;
            ball.vAngle = ball.vx * 0.015;
            ball.lastShooter = p.id;
            p.bumpCooldown = 0.35;
            audio.playBounce(360, (ball.x - rect.cx) / (rect.w * 0.5), 'top');
          }
        }
      }
    }

    if (wantJump && p.onGround) {
      p.vy = jumpVel;
      p.onGround = false;
      p.jumpAnim = 1;

      // Launching a smart high-arc shot aimed right at the rival hoop!
      for (const ball of bball.balls) {
        if (ball.carrierId === p.id) {
          ball.carrierId = null;
          const targetHoop = p.id === 'red' ? rightHoop : leftHoop;
          const dx = targetHoop.rimX - ball.x;
          const dy = (targetHoop.rimY - 12) - ball.y;
          const flightTime = Math.max(0.55, Math.min(1.05, Math.abs(dx) / 520 + 0.35));
          const shotGravity = 680;
          const jitter = (Math.random() - 0.5) * 32;
          ball.vx = (dx / flightTime) + jitter;
          ball.vy = (dy - 0.5 * shotGravity * flightTime * flightTime) / flightTime;
          ball.vAngle = ball.vx * 0.014;
          ball.shotStartX = p.x;
          ball.lastShooter = p.id;
          p.bumpCooldown = 0.25;
          audio.playBounce(440, (ball.x - rect.cx) / (rect.w * 0.5), 'top');
        }
      }
    }

    p.vy += playerGravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.x = Math.max(rect.x + 34, Math.min(rect.x + rect.w - 34, p.x));
    if (p.y >= floorY - 55) {
      p.y = floorY - 55;
      p.vy = 0;
      p.onGround = true;
    }

    // Bump, DRIBBLE, shoot, OR SLAM DUNK when a player touches the ball!
    for (const ball of bball.balls) {
      if (bball.draggedBall === ball || p.bumpCooldown > 0) continue;
      if (ball.carrierId === p.id) continue;

      const dx = ball.x - p.x;
      const dy = ball.y - (p.y - 8);
      const dist = Math.hypot(dx, dy);
      if (dist <= ball.radius + 38) {
        const targetHoop = p.id === 'red' ? rightHoop : leftHoop;
        const sideKey = p.id === 'red' ? 'left' : 'right';
        const nearRim = !p.onGround && Math.hypot(p.x - targetHoop.rimX, p.y - targetHoop.rimY) < 120;

        if (nearRim && ball.swishCooldown <= 0) {
          // BOOM — SLAM DUNK!
          ball.carrierId = null;
          p.bumpCooldown = 0.35;
          p.jumpAnim = 1;
          ball.x = targetHoop.rimX;
          ball.y = targetHoop.rimY + 10;
          ball.vx = (p.id === 'red' ? 1 : -1) * 40;
          ball.vy = 560;
          ball.swishCooldown = 0.9;
          bball.scores[sideKey] += 2;
          effects.shake = 16;
          spawnBurst(effects, targetHoop.rimX, targetHoop.rimY, p.color, 36);
          spawnBurst(effects, targetHoop.rimX, targetHoop.rimY, '#ffd166', 24);
          audio.playOut();
          audio.playWinner();
          audio.playWhistle();
          if (bball.ref) {
            bball.ref.celebrate = 1.8;
            refSay(bball.ref, 'SLAM DUNK! IT IS GOOD!');
          }
          bball.popTexts.push({
            x: targetHoop.rimX,
            y: targetHoop.rimY - 36,
            text: 'SLAM DUNK! +2',
            color: '#ffe599',
            age: 0,
            duration: 1.1,
          });
        } else if (p.onGround) {
          // Pick up & DRIBBLE right in front of the player! (Even steals from rival!)
          ball.carrierId = p.id;
          p.bumpCooldown = 0.35;
          ball.vx = 0;
          ball.vy = 0;
          ball.shotStartX = p.x;
        } else {
          // Airborne bump / shoot
          ball.carrierId = null;
          p.bumpCooldown = 0.24;
          p.jumpAnim = 1;
          const shotDir = p.id === 'red' ? 1 : -1;
          ball.vx = p.vx * 0.55 + shotDir * (220 + Math.random() * 140);
          ball.vy = Math.min(-520, p.vy * 0.65 - 420 - Math.random() * 90);
          ball.vAngle = ball.vx * 0.015;
          ball.shotStartX = p.x;
          ball.lastShooter = p.id;
          audio.playBounce(420, (ball.x - rect.cx) / (rect.w * 0.5), 'top');
        }
      }
    }
  }

  // Update both basketballs (floatier gravity for loftier high-arc shots!)
  const gravity = 680;
  for (const ball of bball.balls) {
    if (ball.swishCooldown > 0) ball.swishCooldown -= dt;
    if (bball.draggedBall === ball) {
      ball.carrierId = null;
      continue;
    }

    // Smooth dribbling animation when a player is carrying the ball!
    if (ball.carrierId) {
      const carrier = bball.players.find((pl) => pl.id === ball.carrierId);
      if (carrier) {
        ball.dribblePhase = (ball.dribblePhase || 0) + dt * 11;
        const bounce = Math.abs(Math.sin(ball.dribblePhase));
        const dribbleX = carrier.x + carrier.facing * 36;
        const bottomY = floorY - ball.radius;
        ball.x = Math.max(rect.x + ball.radius, Math.min(rect.x + rect.w - ball.radius, dribbleX));
        ball.y = bottomY - bounce * 42;
        ball.angle += carrier.vx * dt * 0.03;
        ball.shotStartX = carrier.x;
        continue;
      } else {
        ball.carrierId = null;
      }
    }

    const prevY = ball.y;
    ball.vy += gravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.angle += ball.vAngle * dt;
    ball.vx *= Math.pow(0.996, dt * 60);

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
    } else if (ball.y + ball.radius > floorY) {
      ball.y = floorY - ball.radius;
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

    // Detect swish through either hoop
    if (ball.swishCooldown <= 0 && ball.vy > 0 && prevY < leftHoop.rimY && ball.y >= leftHoop.rimY) {
      const checkHoop = (hoop, sideKey, color) => {
        if (Math.abs(ball.x - hoop.rimX) <= hoop.rimRadius + 14) {
          const isThree = Math.abs((ball.shotStartX ?? rect.cx) - hoop.rimX) > threePtRadius;
          const pts = isThree ? 3 : 2;
          const scorer = ball.lastShooter === 'ref' ? 'ref' : sideKey;
          bball.scores[scorer] = (bball.scores[scorer] || 0) + pts;
          ball.swishCooldown = 0.75;
          spawnBurst(effects, hoop.rimX, hoop.rimY, scorer === 'ref' ? '#f8fafc' : color, 28);
          spawnBurst(effects, hoop.rimX, hoop.rimY, '#ffd166', 16);
          audio.playWinner();
          audio.playWhistle();
          if (bball.ref) {
            bball.ref.celebrate = 1.6;
            refSay(
              bball.ref,
              scorer === 'ref'
                ? 'REF SCORES! HA HA!'
                : isThree
                ? 'THREE POINTER! SWISH!'
                : 'BUCKET! GOOD SHOT!'
            );
          }
          bball.popTexts.push({
            x: hoop.rimX,
            y: hoop.rimY - 30,
            text: scorer === 'ref' ? `REF +${pts}!` : isThree ? 'SWISH! +3' : 'SWISH! +2',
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

  ctx.beginPath();
  ctx.arc(leftHoop.rimX, leftHoop.rimY, threePtRadius, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rightHoop.rimX, rightHoop.rimY, threePtRadius, Math.PI * 0.52, Math.PI * 1.48);
  ctx.stroke();

  const keyW = Math.max(96, rect.w * 0.12);
  const keyH = Math.min(180, rect.h * 0.34);
  ctx.fillStyle = 'rgba(20, 48, 92, 0.28)';
  ctx.fillRect(rect.x, rect.cy - keyH * 0.5, keyW, keyH);
  ctx.strokeRect(rect.x, rect.cy - keyH * 0.5, keyW, keyH);
  ctx.fillRect(rect.x + rect.w - keyW, rect.cy - keyH * 0.5, keyW, keyH);
  ctx.strokeRect(rect.x + rect.w - keyW, rect.cy - keyH * 0.5, keyW, keyH);

  // Floor shadows under both basketballs
  const floorY = rect.y + rect.h - 4;
  for (const ball of bball.balls) {
    const heightRatio = Math.max(0.25, 1 - (floorY - ball.y) / rect.h);
    ctx.fillStyle = `rgba(35, 18, 4, ${(0.32 * heightRatio).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, floorY, ball.radius * (0.55 + 0.55 * heightRatio), 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Confetti particles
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

  // Hoops
  drawHoop(ctx, leftHoop, 'left');
  drawHoop(ctx, rightHoop, 'right');

  // Talking striped-shirt Referee!
  if (bball.ref) {
    drawReferee(ctx, bball.ref, rect.y + rect.h - 190);
  }

  // All 8 players
  for (const p of bball.players) {
    drawPlayer(ctx, p);
  }

  // Both basketballs
  for (const ball of bball.balls) {
    drawBasketball(ctx, ball, bball.draggedBall === ball);
  }

  // Minimal scoreboard at top center (RED — REF — BLU)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10, 20, 40, 0.82)';
  ctx.beginPath();
  ctx.roundRect(rect.cx - 175, rect.y + 12, 350, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillStyle = '#ff6b81';
  ctx.fillText(`RED ${bball.scores.left}`, rect.cx - 110, rect.y + 35);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`REF ${bball.scores.ref || 0}`, rect.cx, rect.y + 35);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`BLU ${bball.scores.right}`, rect.cx + 110, rect.y + 35);

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillText('#1 WASD', rect.cx - 110, rect.y + 66);
  ctx.fillText('AI REF', rect.cx, rect.y + 66);
  ctx.fillText('#1 ARROWS', rect.cx + 110, rect.y + 66);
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
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hoop.boardX, hoop.rimY - 12);
  ctx.lineTo(side === 'left' ? hoop.boardX - 40 : hoop.boardX + 40, hoop.rimY - 12);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hoop.boardX, hoop.boardTop);
  ctx.lineTo(hoop.boardX, hoop.boardBottom);
  ctx.stroke();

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

  ctx.strokeStyle = '#ff5400';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(hoop.rimX - rw, hoop.rimY);
  ctx.lineTo(hoop.rimX + rw, hoop.rimY);
  ctx.stroke();
  ctx.restore();
}

function refSay(ref, line) {
  ref.sayText = line;
  ref.sayTimer = 2.2;
  if (!audio.isMuted() && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(line);
      utter.rate = 1.12;
      utter.pitch = 1.05;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis optional
    }
  }
}

function drawReferee(ctx, ref, floorY) {
  ctx.save();
  const hop = ref.celebrate > 0 ? Math.abs(Math.sin(ref.celebrate * 10)) * 26 : 0;
  ctx.translate(ref.x, floorY - hop);
  ctx.scale(4.2, 4.2);

  // Legs
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, 16);
  ctx.lineTo(-8, 34);
  ctx.moveTo(5, 16);
  ctx.lineTo(8, 34);
  ctx.stroke();

  // Arms raise up signaling "GOOD!" when someone scores
  const armsUp = ref.celebrate > 0.1;
  ctx.strokeStyle = '#f5c6a5';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-13, -4);
  ctx.lineTo(-22, armsUp ? -30 : 8);
  ctx.moveTo(13, -4);
  ctx.lineTo(22, armsUp ? -30 : 8);
  ctx.stroke();

  // Black-and-white striped jersey
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-13, -12, 26, 28, 6);
  ctx.clip();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-13, -12, 26, 28);
  ctx.fillStyle = '#0f172a';
  for (let sx = -11; sx <= 11; sx += 7) {
    ctx.fillRect(sx, -12, 3.5, 28);
  }
  ctx.restore();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-13, -12, 26, 28, 6);
  ctx.stroke();

  // Head
  ctx.fillStyle = '#f5c6a5';
  ctx.beginPath();
  ctx.arc(0, -23, 11.5, 0, Math.PI * 2);
  ctx.fill();

  // Cap
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -26, 11.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(ref.facing > 0 ? 0 : -14, -27, 14, 3);

  // Eyes following the ball
  const eyeShift = ref.facing * 2;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-3.5 + eyeShift, -21, 1.8, 0, Math.PI * 2);
  ctx.arc(3.5 + eyeShift, -21, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Silver whistle
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(ref.facing * 3, -4, 3, 0, Math.PI * 2);
  ctx.fill();

  // Comic speech bubble when calling a play!
  if (ref.sayTimer > 0 && ref.sayText) {
    ctx.save();
    ctx.font = '800 12px -apple-system, BlinkMacSystemFont, sans-serif';
    const tw = ctx.measureText(ref.sayText).width;
    const bw = tw + 18;
    const bh = 24;
    const by = -68;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ref.sayText, 0, by + bh * 0.5 + 1);
    ctx.restore();
  }

  ctx.restore();
}

function drawPlayer(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(6.0, 6.0);

  // Subtle white triangle arrow over the human-controlled #1 player on each team
  if (p.isHuman) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -45);
    ctx.lineTo(-6, -54);
    ctx.lineTo(6, -54);
    ctx.closePath();
    ctx.fill();
  }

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

  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.ellipse(-legSpread, 36, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(legSpread, 36, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const armUp = p.jumpAnim > 0.1 || !p.onGround;
  ctx.strokeStyle = '#f5c6a5';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(-22, armUp ? -28 : 8);
  ctx.moveTo(14, -4);
  ctx.lineTo(22, armUp ? -28 : 8);
  ctx.stroke();

  ctx.fillStyle = p.color;
  ctx.strokeStyle = p.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -12, 28, 30, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.label, 0, 4);

  // Head — cute metallic robot for AI teammates, human for #1!
  if (p.isHuman) {
    ctx.fillStyle = '#f5c6a5';
    ctx.beginPath();
    ctx.arc(0, -24, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.color;
    ctx.fillRect(-13, -31, 26, 5);

    const eyeShift = p.facing * 2.5;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-4 + eyeShift, -22, 2, 0, Math.PI * 2);
    ctx.arc(4 + eyeShift, -22, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Antenna with glowing team orb
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(0, -45);
    ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, -46, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Square silver robot head
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-13, -36, 26, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Glowing robot visor
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-10, -30, 20, 9, 3);
    ctx.fill();
    const eyeShift = p.facing * 1.8;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(-4 + eyeShift, -25.5, 2.5, 0, Math.PI * 2);
    ctx.arc(4 + eyeShift, -25.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBasketball(ctx, ball, dragging) {
  const r = ball.radius;
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.angle);

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, ball.c1 || '#ffae52');
  grad.addColorStop(0.45, ball.c2 || '#f96d00');
  grad.addColorStop(1, ball.c3 || '#8c3100');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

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

  ctx.strokeStyle = dragging ? '#fff3b0' : 'rgba(255, 220, 180, 0.35)';
  ctx.lineWidth = dragging ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
