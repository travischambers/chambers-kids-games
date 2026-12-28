export const meta = {
  id: 'sky-wipeout',
  name: 'Sky Wipeout',
  icon: '☁️',
  blurb: 'Split-screen sky obstacle course with giant bouncy balls and swinging bars!',
  accent: '#ec4899',
  authors: ['Archie', 'Rocky'],
  category: 'courses',
  order: 16,
};

const MAX_PARTICLES = 100;
const COURSE_LEN = 3800;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function playBeep(audio, f1, f2, dur = 0.14, vol = 0.11) {
  if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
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
  let pads = [];
  let balls = []; // Giant bouncy wipeout balls!
  let pendulums = []; // Swinging cloud bars!
  let particles = [];
  let time = 0;
  let winTimer = 0;
  let winner = '';
  let goalX = COURSE_LEN;

  function makePlayer(id, label, color, bandColor) {
    return {
      id,
      label,
      color,
      bandColor,
      x: 80,
      y: 260,
      vx: 0,
      vy: 0,
      w: 30,
      h: 38,
      onGround: false,
      jumpsLeft: 2,
      dir: 1,
      cameraX: 0,
      checkpoint: { x: 80, y: 260 },
      activated: new Set([0]),
      wins: 0,
      shake: 0,
    };
  }

  const players = [
    makePlayer(1, 'P1 WASD', '#38bdf8', '#facc15'),
    makePlayer(2, 'P2 ARROWS', '#f472b6', '#4ade80'),
  ];

  function spawnBurst(pid, x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(70, 260);
      particles.push({
        pid,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: rand(4, 9),
        color,
        life: 0,
        maxLife: rand(0.35, 0.7),
      });
    }
  }

  function buildCourse() {
    pads = [];
    balls = [];
    pendulums = [];
    particles = [];
    winTimer = 0;
    winner = '';

    const baseY = Math.max(300, height - 150);
    pads.push({ id: 0, x: 20, y: baseY, w: 180, h: 28, color: '#4ade80', type: 'solid', checkpoint: true });

    let curX = 200;
    let curY = baseY;
    let id = 1;
    while (curX < COURSE_LEN - 260) {
      const gap = rand(82, 148);
      const pw = rand(85, 138);
      curX += gap;
      curY = Math.max(165, Math.min(baseY + 25, curY + rand(-70, 62)));
      const roll = Math.random();
      const isCp = id % 6 === 0;
      const type = isCp ? 'checkpoint' : roll < 0.34 ? 'trampoline' : roll < 0.62 ? 'ice' : 'solid';
      const color =
        type === 'checkpoint'
          ? '#22c55e'
          : type === 'trampoline'
          ? '#f43f5e'
          : type === 'ice'
          ? '#bae6fd'
          : '#a855f7';
      pads.push({ id, x: curX, y: curY, w: pw, h: 26, color, type, checkpoint: isCp });

      if (!isCp && Math.random() < 0.6) {
        balls.push({
          x: curX + pw / 2,
          y: curY - 34,
          r: 28,
          color: Math.random() < 0.5 ? '#ef4444' : '#facc15',
          phase: rand(0, Math.PI * 2),
        });
      } else if (!isCp && Math.random() < 0.55) {
        pendulums.push({
          px: curX + pw / 2,
          py: curY - 170,
          len: 120,
          phase: rand(0, Math.PI * 2),
          speed: rand(2.6, 3.8),
        });
      }

      curX += pw;
      id += 1;
    }

    goalX = curX + 110;
    pads.push({ id: 9999, x: curX + 40, y: Math.max(210, curY), w: 220, h: 34, color: '#facc15', type: 'goal' });

    const startPt = { x: 85, y: baseY - 50 };
    for (const p of players) {
      p.x = startPt.x;
      p.y = startPt.y;
      p.vx = 0;
      p.vy = 0;
      p.checkpoint = { ...startPt };
      p.activated = new Set([0]);
      p.cameraX = 0;
      p.shake = 0;
      p.jumpsLeft = 2;
    }
  }

  function reset() {
    players[0].wins = 0;
    players[1].wins = 0;
    buildCourse();
  }

  function doJump(p) {
    audio?.unlock?.();
    if (p.jumpsLeft > 0) {
      p.vy = p.jumpsLeft === 2 ? -560 : -500;
      p.jumpsLeft -= 1;
      p.onGround = false;
      spawnBurst(p.id, p.x + p.w / 2, p.y + p.h, '#ffffff', 6);
      playBeep(audio, 280, 560, 0.12);
    }
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    const wasDown = keys.has(k);
    keys.add(k);
    if (!wasDown) {
      if (k === 'w' || k === ' ') doJump(players[0]);
      if (k === 'arrowup') doJump(players[1]);
      if (k === 'r') buildCourse();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  window.addEventListener('keydown', onKeyDown, { signal: ctx.signal });
  window.addEventListener('keyup', onKeyUp, { signal: ctx.signal });

  buildCourse();

  function update(dt) {
    const step = Math.min(dt, 0.04);
    time += step;
    if (winTimer > 0) {
      winTimer -= step;
      if (winTimer <= 0) buildCourse();
    }

    const halfW = width / 2;

    for (const p of players) {
      p.shake = Math.max(0, p.shake - step * 30);
      let mx = 0;
      if (p.id === 1) {
        if (keys.has('a')) mx -= 1;
        if (keys.has('d')) mx += 1;
      } else {
        if (keys.has('arrowleft')) mx -= 1;
        if (keys.has('arrowright')) mx += 1;
      }

      const speed = 325;
      p.vx += (mx * speed - p.vx) * Math.min(1, step * (p.onIce ? 3.5 : 14));
      if (mx !== 0) p.dir = mx > 0 ? 1 : -1;

      p.vy = Math.min(920, p.vy + 1300 * step);
      const prevBottom = p.y + p.h;
      p.x = Math.max(0, p.x + p.vx * step);
      p.y += p.vy * step;
      p.onGround = false;
      p.onIce = false;

      for (const pad of pads) {
        if (
          p.vy >= 0 &&
          p.x + p.w > pad.x + 4 &&
          p.x < pad.x + pad.w - 4 &&
          prevBottom <= pad.y + 14 &&
          p.y + p.h >= pad.y
        ) {
          p.y = pad.y - p.h;
          p.onGround = true;
          p.jumpsLeft = 2;
          p.onIce = pad.type === 'ice';
          if (pad.type === 'trampoline') {
            p.vy = -800;
            p.onGround = false;
            p.shake = 6;
            spawnBurst(p.id, p.x + p.w / 2, pad.y, '#facc15', 10);
            playBeep(audio, 220, 740, 0.16);
          } else {
            p.vy = 0;
          }
          if (pad.checkpoint && !p.activated.has(pad.id)) {
            p.activated.add(pad.id);
            p.checkpoint = { x: pad.x + pad.w / 2 - p.w / 2, y: pad.y - p.h - 10 };
            spawnBurst(p.id, pad.x + pad.w / 2, pad.y - 20, '#4ade80', 12);
            playBeep(audio, 540, 880, 0.14);
          }
        }
      }

      // Giant bouncy wipeout balls!
      for (const b of balls) {
        const dx = p.x + p.w / 2 - b.x;
        const dy = p.y + p.h / 2 - b.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < b.r + 18) {
          p.vx = (dx / dist) * 440;
          p.vy = -480;
          p.onGround = false;
          p.jumpsLeft = 2;
          p.shake = 6;
          spawnBurst(p.id, b.x, b.y, b.color, 8);
          playBeep(audio, 200, 520, 0.13);
        }
      }

      // Swinging cloud bars!
      for (const pd of pendulums) {
        const ang = Math.sin(time * pd.speed + pd.phase) * 0.95;
        const bx = pd.px + Math.sin(ang) * pd.len;
        const by = pd.py + Math.cos(ang) * pd.len;
        if (Math.hypot(p.x + p.w / 2 - bx, p.y + p.h / 2 - by) < 32) {
          p.vx = Math.cos(ang) > 0 ? -360 : 360;
          p.vy = -340;
          p.shake = 6;
          spawnBurst(p.id, bx, by, '#facc15', 8);
          playBeep(audio, 180, 100, 0.12);
        }
      }

      // Reach finish crown (handles ties!)
      if (winTimer <= 0 && p.x >= goalX - 24) {
        const other = players[p.id === 1 ? 1 : 0];
        winTimer = 2.4;
        if (Math.abs(other.x - p.x) < 48) {
          winner = '🤝 EPIC TIE! BOTH WIN!';
          players[0].wins += 1;
          players[1].wins += 1;
        } else {
          winner = `${p.label} WINS!`;
          p.wins += 1;
        }
        spawnBurst(p.id, goalX, p.y - 40, '#facc15', 24);
        playBeep(audio, 440, 880, 0.32, 0.16);
      }

      // Fell into the clouds -> back to checkpoint!
      if (p.y > height + 30) {
        p.x = p.checkpoint.x;
        p.y = p.checkpoint.y;
        p.vx = 0;
        p.vy = -120;
        p.jumpsLeft = 2;
        p.shake = 7;
      }

      const targetCam = Math.max(0, p.x - halfW * 0.32);
      p.cameraX += (targetCam - p.cameraX) * Math.min(1, step * 8);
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
      pt.vy += 450 * step;
    }
  }

  function renderViewport(c, vp, vx, vw) {
    c.save();
    c.beginPath();
    c.rect(vx, 0, vw, height);
    c.clip();
    c.translate(vx, 0);

    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, vp.id === 1 ? '#0284c7' : '#db2777');
    sky.addColorStop(0.7, vp.id === 1 ? '#bae6fd' : '#fbcfe8');
    sky.addColorStop(1, '#ffffff');
    c.fillStyle = sky;
    c.fillRect(0, 0, vw, height);

    if (vp.shake > 0.2) c.translate(rand(-vp.shake, vp.shake), rand(-vp.shake, vp.shake));

    const camX = vp.cameraX;
    c.save();
    c.translate(-camX, 0);

    for (const pad of pads) {
      if (pad.x + pad.w < camX - 60 || pad.x > camX + vw + 60) continue;
      c.fillStyle = pad.color;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(pad.x, pad.y, pad.w, pad.h, 12);
      c.fill();
      c.stroke();

      if (pad.type === 'trampoline') {
        c.fillStyle = '#fef08a';
        c.font = 'bold 12px sans-serif';
        c.textAlign = 'center';
        c.fillText('BOING!', pad.x + pad.w / 2, pad.y + 17);
      } else if (pad.type === 'checkpoint') {
        const active = vp.activated.has(pad.id);
        c.fillStyle = '#ffffff';
        c.fillRect(pad.x + pad.w / 2 - 2, pad.y - 40, 4, 40);
        c.fillStyle = active ? '#4ade80' : '#94a3b8';
        c.beginPath();
        c.moveTo(pad.x + pad.w / 2 + 2, pad.y - 40);
        c.lineTo(pad.x + pad.w / 2 + 24, pad.y - 30);
        c.lineTo(pad.x + pad.w / 2 + 2, pad.y - 20);
        c.closePath();
        c.fill();
      }
    }

    // Giant bouncy balls
    for (const b of balls) {
      if (b.x < camX - 60 || b.x > camX + vw + 60) continue;
      const bounce = Math.sin(time * 4 + b.phase) * 5;
      c.fillStyle = b.color;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(b.x, b.y + bounce, b.r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.beginPath();
      c.arc(b.x - 8, b.y + bounce - 8, 8, 0, Math.PI * 2);
      c.fill();
    }

    // Swinging pendulums
    for (const pd of pendulums) {
      if (pd.px < camX - 180 || pd.px > camX + vw + 180) continue;
      const ang = Math.sin(time * pd.speed + pd.phase) * 0.95;
      const bx = pd.px + Math.sin(ang) * pd.len;
      const by = pd.py + Math.cos(ang) * pd.len;
      c.strokeStyle = '#334155';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(pd.px, pd.py);
      c.lineTo(bx, by);
      c.stroke();
      c.fillStyle = '#f97316';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(bx, by, 20, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    // Finish crown + bright banner!
    const fy = pads[pads.length - 1]?.y || 300;
    c.fillStyle = '#fef08a';
    c.fillRect(goalX - 5, fy - 120, 10, 120);
    c.fillStyle = '#0f172a';
    c.fillRect(goalX - 42, fy - 96, 84, 24);
    c.fillStyle = '#facc15';
    c.font = 'bold 14px sans-serif';
    c.textAlign = 'center';
    c.fillText('FINISH!', goalX, fy - 79);
    c.font = '52px sans-serif';
    c.fillText('👑', goalX, fy - 126 + Math.sin(time * 5) * 6);

    // Draw player
    c.save();
    c.translate(vp.x + vp.w / 2, vp.y + vp.h / 2);
    c.scale(vp.dir, 1);
    c.fillStyle = vp.color;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-vp.w / 2, -vp.h / 2, vp.w, vp.h, 10);
    c.fill();
    c.stroke();
    c.fillStyle = vp.bandColor;
    c.fillRect(-vp.w / 2, -13, vp.w, 5);
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.arc(6, -5, 3, 0, Math.PI * 2);
    c.fill();
    c.restore();

    for (const pt of particles) {
      if (pt.pid !== vp.id) continue;
      const a = 1 - pt.life / pt.maxLife;
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    c.restore();

    // HUD pill
    const pct = Math.min(100, Math.round((vp.x / Math.max(1, goalX)) * 100));
    const hud = `${vp.label} • ${pct}% • 🏆${vp.wins}`;
    c.fillStyle = 'rgba(15,23,42,0.72)';
    c.strokeStyle = vp.color;
    c.lineWidth = 2.5;
    c.font = 'bold 15px system-ui, sans-serif';
    const pw = Math.min(vw - 20, Math.max(170, c.measureText(hud).width + 24));
    c.beginPath();
    c.roundRect((vw - pw) / 2, 12, pw, 34, 17);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(hud, vw / 2, 29);

    c.restore();
  }

  function render(c) {
    const halfW = width / 2;
    renderViewport(c, players[0], 0, halfW);
    renderViewport(c, players[1], halfW, halfW);
    c.fillStyle = '#fef08a';
    c.fillRect(halfW - 2, 0, 4, height);

    if (winTimer > 0) {
      c.save();
      c.font = '900 42px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 8;
      c.strokeText(`🎉 ${winner} 🎉`, width / 2, height * 0.34);
      c.fillStyle = '#facc15';
      c.fillText(`🎉 ${winner} 🎉`, width / 2, height * 0.34);
      c.restore();
    }
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  return { update, render, resize, reset };
}
