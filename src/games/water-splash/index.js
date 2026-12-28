export const meta = {
  id: 'water-splash',
  name: 'Water Splash',
  icon: '🌊',
  blurb: 'Split-screen water obstacle course with geysers, lily pads, and jumping fish!',
  accent: '#06b6d4',
  authors: ['Archie', 'Rocky'],
  category: 'courses',
  order: 17,
};

const MAX_PARTICLES = 100;
const COURSE_LEN = 4200;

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
  let geysers = [];
  let fish = [];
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
        vy: Math.sin(ang) * spd - 70,
        size: rand(4, 9),
        color,
        life: 0,
        maxLife: rand(0.35, 0.7),
      });
    }
  }

  function buildCourse() {
    pads = [];
    geysers = [];
    fish = [];
    particles = [];
    winTimer = 0;
    winner = '';

    const waterY = height - 64;
    const baseY = Math.max(260, waterY - 82);
    pads.push({
      id: 0,
      x: 20,
      y: baseY,
      baseY,
      w: 185,
      h: 24,
      color: '#22c55e',
      type: 'lily',
      checkpoint: true,
      phase: 0,
    });

    let curX = 205;
    let curY = baseY;
    let id = 1;
    while (curX < COURSE_LEN - 280) {
      const gap = rand(60, 128);
      const pw = rand(95, 155);
      curX += gap;
      curY = Math.max(175, Math.min(waterY - 40, curY + rand(-55, 50)));
      const isCp = id % 5 === 0;
      const roll = Math.random();
      const type = isCp ? 'checkpoint' : roll < 0.35 ? 'raft' : 'lily';
      const color = isCp ? '#4ade80' : type === 'raft' ? '#b45309' : '#16a34a';
      pads.push({
        id,
        x: curX,
        y: curY,
        baseY: curY,
        w: pw,
        h: type === 'raft' ? 22 : 18,
        color,
        type,
        checkpoint: isCp,
        phase: rand(0, Math.PI * 2),
      });

      if (!isCp && Math.random() < 0.38) {
        geysers.push({ x: curX - gap / 2, w: 34, phase: rand(0, Math.PI * 2) });
      }
      if (!isCp && Math.random() < 0.42) {
        fish.push({
          x: curX + pw / 2,
          phase: rand(0, Math.PI * 2),
          speed: rand(1.9, 2.8),
        });
      }

      curX += pw;
      id += 1;
    }

    goalX = curX + 110;
    pads.push({
      id: 9999,
      x: curX + 30,
      y: Math.max(220, baseY),
      baseY: Math.max(220, baseY),
      w: 220,
      h: 28,
      color: '#facc15',
      type: 'goal',
      phase: 0,
    });

    const startPt = { x: 85, y: baseY - 48 };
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
      spawnBurst(p.id, p.x + p.w / 2, p.y + p.h, '#bae6fd', 7);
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

    for (const pad of pads) {
      if (pad.type === 'raft') {
        pad.y = pad.baseY + Math.sin(time * 2.4 + pad.phase) * 18;
      }
    }

    const halfW = width / 2;
    const waterY = height - 64;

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

      p.vx += (mx * 325 - p.vx) * Math.min(1, step * 14);
      if (mx !== 0) p.dir = mx > 0 ? 1 : -1;
      p.vy = Math.min(900, p.vy + 1280 * step);

      const prevBottom = p.y + p.h;
      p.x = Math.max(0, p.x + p.vx * step);
      p.y += p.vy * step;
      p.onGround = false;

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
          p.vy = 0;
          if (pad.checkpoint && !p.activated.has(pad.id)) {
            p.activated.add(pad.id);
            p.checkpoint = { x: pad.x + pad.w / 2 - p.w / 2, y: pad.y - p.h - 10 };
            spawnBurst(p.id, pad.x + pad.w / 2, pad.y - 20, '#4ade80', 12);
            playBeep(audio, 540, 880, 0.14);
          }
        }
      }

      // Fountain geysers blast you sky-high!
      for (const g of geysers) {
        if (Math.abs(p.x + p.w / 2 - g.x) < g.w && p.y + p.h > waterY - 220) {
          p.vy = Math.min(p.vy, -720);
          p.jumpsLeft = 2;
          spawnBurst(p.id, g.x, p.y + p.h, '#e0f2fe', 4);
        }
      }

      // Jumping fish bumpers!
      for (const f of fish) {
        const fy = waterY - Math.max(0, Math.sin(time * f.speed + f.phase)) * 210;
        if (Math.hypot(p.x + p.w / 2 - f.x, p.y + p.h / 2 - fy) < 28) {
          p.vx = (p.x + p.w / 2 < f.x ? -1 : 1) * 320;
          p.vy = -420;
          p.shake = 5;
          spawnBurst(p.id, f.x, fy, '#fb923c', 8);
          playBeep(audio, 220, 440, 0.12);
        }
      }

      // Splash in the water -> back to checkpoint!
      if (p.y + p.h > waterY + 10) {
        spawnBurst(p.id, p.x + p.w / 2, waterY, '#38bdf8', 16);
        p.x = p.checkpoint.x;
        p.y = p.checkpoint.y;
        p.vx = 0;
        p.vy = -140;
        p.jumpsLeft = 2;
        p.shake = 6;
      }

      // Reach Treasure Chest finish!
      if (winTimer <= 0 && p.x >= goalX - 28) {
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
        spawnBurst(p.id, goalX, p.y - 30, '#facc15', 24);
        playBeep(audio, 440, 880, 0.32, 0.16);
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
      pt.vy += 460 * step;
    }
  }

  function renderViewport(c, vp, vx, vw) {
    c.save();
    c.beginPath();
    c.rect(vx, 0, vw, height);
    c.clip();
    c.translate(vx, 0);

    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#0ea5e9');
    sky.addColorStop(0.65, '#7dd3fc');
    sky.addColorStop(1, '#e0f2fe');
    c.fillStyle = sky;
    c.fillRect(0, 0, vw, height);

    if (vp.shake > 0.2) c.translate(rand(-vp.shake, vp.shake), rand(-vp.shake, vp.shake));

    const camX = vp.cameraX;
    const waterY = height - 64;

    c.save();
    c.translate(-camX, 0);

    // Fountain geysers
    for (const g of geysers) {
      if (g.x < camX - 60 || g.x > camX + vw + 60) continue;
      const gh = 175 + Math.sin(time * 9 + g.phase) * 28;
      c.fillStyle = 'rgba(224, 242, 254, 0.72)';
      c.beginPath();
      c.roundRect(g.x - g.w / 2, waterY - gh, g.w, gh + 20, 14);
      c.fill();
    }

    // Jumping fish
    for (const f of fish) {
      if (f.x < camX - 60 || f.x > camX + vw + 60) continue;
      const fy = waterY - Math.max(0, Math.sin(time * f.speed + f.phase)) * 210;
      c.font = '30px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('🐠', f.x, fy);
    }

    // Lily pads, rafts & checkpoints
    for (const pad of pads) {
      if (pad.x + pad.w < camX - 60 || pad.x > camX + vw + 60) continue;
      c.fillStyle = pad.color;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(pad.x, pad.y, pad.w, pad.h, pad.type === 'lily' ? 12 : 6);
      c.fill();
      c.stroke();

      if (pad.checkpoint && pad.type === 'checkpoint') {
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

    // Treasure Chest Finish
    const fy = pads[pads.length - 1]?.y || 300;
    c.font = '52px sans-serif';
    c.textAlign = 'center';
    c.fillText('🧰', goalX, fy - 24);
    c.fillStyle = '#0f172a';
    c.font = 'bold 14px sans-serif';
    c.fillText('FINISH!', goalX, fy - 62);

    // Player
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

    // Sparkling Water waves
    c.fillStyle = '#0284c7';
    c.beginPath();
    c.moveTo(0, height);
    for (let x = 0; x <= vw + 24; x += 24) {
      c.lineTo(x, waterY + Math.sin(time * 4 + (x + camX) * 0.03) * 6);
    }
    c.lineTo(vw, height);
    c.closePath();
    c.fill();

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
