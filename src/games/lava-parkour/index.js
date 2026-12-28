export const meta = {
  id: 'lava-parkour',
  name: 'Lava Parkour',
  icon: '🌋',
  blurb: 'Split-screen parkour race over bubbling lava to the crown!',
  accent: '#fb923c',
  authors: ['Archie', 'Rocky'],
  category: 'courses',
  order: 14,
};

const MAX_PARTICLES = 120;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function playSound(audio, type) {
  if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    if (type === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.12);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(audio.compressor);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'bounce') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(audio.compressor);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(990, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(audio.compressor);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.09);
      osc.frequency.setValueAtTime(659, now + 0.18);
      osc.frequency.setValueAtTime(880, now + 0.27);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(audio.compressor);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  } catch {
    // Ignore audio errors
  }
}

export function mount(ctx) {
  let width = ctx.width || 800;
  let height = ctx.height || 600;
  const audio = ctx.audio;

  let platforms = [];
  let coins = [];
  let particles = [];
  const keys = new Set();
  let level = 1;
  let winTimer = 0;
  let winnerLabel = '';
  let time = 0;
  let goal = { x: 2000, y: 300 };

  const players = [
    {
      id: 1,
      label: 'P1 WASD',
      x: 90,
      y: 260,
      vx: 0,
      vy: 0,
      w: 32,
      h: 38,
      onGround: false,
      jumpsLeft: 2,
      dir: 1,
      color: '#38bdf8',
      bandColor: '#facc15',
      cameraX: 0,
      checkpoint: { x: 90, y: 260 },
      activatedCheckpoints: new Set(),
      takenCoins: new Set(),
      score: 0,
      shake: 0,
      lavaRise: 0,
      eliminated: false,
    },
    {
      id: 2,
      label: 'P2 ARROWS',
      x: 90,
      y: 260,
      vx: 0,
      vy: 0,
      w: 32,
      h: 38,
      onGround: false,
      jumpsLeft: 2,
      dir: 1,
      color: '#f472b6',
      bandColor: '#4ade80',
      cameraX: 0,
      checkpoint: { x: 90, y: 260 },
      activatedCheckpoints: new Set(),
      takenCoins: new Set(),
      score: 0,
      shake: 0,
      lavaRise: 0,
      eliminated: false,
    },
  ];

  function spawnBurst(playerId, x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(80, 290);
      particles.push({
        playerId,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: rand(4, 10),
        color,
        life: 0,
        maxLife: rand(0.35, 0.7),
      });
    }
  }

  function buildCourse() {
    platforms = [];
    coins = [];
    particles = [];
    winTimer = 0;
    winnerLabel = '';
    const baseY = Math.max(300, height - 165);

    // Safe starting island
    platforms.push({
      id: 0,
      x: 20,
      y: baseY,
      w: 190,
      h: 30,
      color: '#22c55e',
      type: 'solid',
      checkpoint: true,
    });

    let curX = 210;
    let curY = baseY;
    const numBlocks = 42 + Math.min(18, level * 4);
    const cpCount = 6;
    const cpIndices = new Set();
    for (let c = 1; c <= cpCount; c++) {
      cpIndices.add(Math.floor((c * numBlocks) / (cpCount + 1)));
    }

    for (let i = 0; i < numBlocks; i++) {
      const gap = rand(65, 130);
      const pw = rand(95, 165);
      curX += gap;
      curY = Math.max(170, Math.min(baseY + 25, curY + rand(-65, 55)));

      const roll = Math.random();
      let type = 'solid';
      let color = '#a855f7';
      if (cpIndices.has(i)) {
        type = 'checkpoint';
        color = '#22c55e';
      } else if (roll < 0.28) {
        type = 'bouncy';
        color = '#facc15';
      } else if (roll < 0.5) {
        type = 'moving';
        color = '#38bdf8';
      }

      platforms.push({
        id: i + 1,
        x: curX,
        y: curY,
        baseY: curY,
        w: pw,
        h: 26,
        color,
        type,
        phase: rand(0, Math.PI * 2),
        amp: type === 'moving' ? rand(30, 58) : 0,
        speed: rand(1.4, 2.3),
        checkpoint: type === 'checkpoint',
      });

      if (Math.random() < 0.75) {
        coins.push({
          id: coins.length,
          x: curX + pw / 2,
          y: curY - rand(42, 78),
          r: 13,
        });
      }

      curX += pw;
    }

    // Finish island with giant crown flag!
    const finishX = curX + 95;
    const finishY = Math.max(200, Math.min(baseY, curY));
    platforms.push({
      id: 9999,
      x: finishX,
      y: finishY,
      w: 220,
      h: 34,
      color: '#f472b6',
      type: 'goal',
    });
    goal = { x: finishX + 120, y: finishY };

    const startPt = { x: 95, y: baseY - 50 };
    for (const p of players) {
      p.checkpoint = { ...startPt };
      p.x = startPt.x;
      p.y = startPt.y;
      p.vx = 0;
      p.vy = 0;
      p.jumpsLeft = 2;
      p.cameraX = 0;
      p.activatedCheckpoints = new Set([0]);
      p.takenCoins = new Set();
      p.shake = 0;
      p.lavaRise = 0;
      p.eliminated = false;
    }
  }

  function reset() {
    level = 1;
    players[0].score = 0;
    players[1].score = 0;
    buildCourse();
  }

  function doJump(player) {
    audio?.unlock?.();
    if (player.jumpsLeft > 0) {
      player.vy = player.jumpsLeft === 2 ? -560 : -500;
      player.jumpsLeft -= 1;
      player.onGround = false;
      spawnBurst(player.id, player.x + player.w / 2, player.y + player.h, '#e0f2fe', 7);
      playSound(audio, 'jump');
    }
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    const wasDown = keys.has(k);
    keys.add(k);
    if (!wasDown) {
      if (k === 'w' || k === ' ') doJump(players[0]);
      if (k === 'arrowup') doJump(players[1]);
      if (k === 'r') reset();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  function onPointerDown(e) {
    const rect = ctx.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < width / 2) {
      doJump(players[0]);
    } else {
      doJump(players[1]);
    }
  }

  window.addEventListener('keydown', onKeyDown, { signal: ctx.signal });
  window.addEventListener('keyup', onKeyUp, { signal: ctx.signal });
  ctx.canvas.addEventListener('pointerdown', onPointerDown, { signal: ctx.signal });

  buildCourse();

  let musicBeatTimer = 0.2;
  let musicStep = 0;

  function playMusicTick() {
    if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
    if (audio.ctx.state !== 'running') return;
    try {
      // Compare P1 & P2 progress: further ahead = softer/smaller, behind = louder/higher!
      const p1Pct = players[0].x / Math.max(1, goal.x);
      const p2Pct = players[1].x / Math.max(1, goal.x);
      const diff = Math.abs(p1Pct - p2Pct);
      const losingRatio = Math.min(1, 0.2 + diff * 1.4);

      const notes = [220, 261.63, 329.63, 293.66, 392.0, 329.63];
      const baseFreq = notes[musicStep % notes.length];
      const freq = baseFreq * (1 + losingRatio * 0.22);
      const vol = 0.025 + losingRatio * 0.075;

      const now = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(audio.compressor);
      osc.start(now);
      osc.stop(now + 0.28);

      musicStep += 1;
      musicBeatTimer = Math.max(0.18, 0.48 - losingRatio * 0.26);
    } catch {
      // Ignore audio glitches
    }
  }

  function update(dt) {
    const step = Math.min(dt, 0.04);
    time += step;

    musicBeatTimer -= step;
    if (musicBeatTimer <= 0) {
      playMusicTick();
    }

    if (winTimer > 0) {
      winTimer -= step;
      if (winTimer <= 0) {
        level += 1;
        buildCourse();
      }
    }

    // Update moving platforms (shared course!)
    for (const p of platforms) {
      if (p.type === 'moving') {
        p.y = p.baseY + Math.sin(time * p.speed + p.phase) * p.amp;
      }
    }

    const halfW = width / 2;
    const baseLavaY = height - 42;

    for (const player of players) {
      player.shake = Math.max(0, player.shake - step * 35);
      if (player.eliminated) continue;

      const lavaY = baseLavaY - player.lavaRise;

      let mx = 0;
      if (player.id === 1) {
        if (keys.has('a')) mx -= 1;
        if (keys.has('d')) mx += 1;
      } else {
        if (keys.has('arrowleft')) mx -= 1;
        if (keys.has('arrowright')) mx += 1;
      }

      const speed = 320;
      player.vx += (mx * speed - player.vx) * Math.min(1, step * 14);
      if (mx !== 0) player.dir = mx > 0 ? 1 : -1;

      player.vy = Math.min(920, player.vy + 1350 * step);

      const prevBottom = player.y + player.h;
      player.x += player.vx * step;
      player.y += player.vy * step;
      player.x = Math.max(0, player.x);
      player.onGround = false;

      for (const p of platforms) {
        if (
          player.vy >= 0 &&
          player.x + player.w > p.x + 4 &&
          player.x < p.x + p.w - 4 &&
          prevBottom <= p.y + 14 &&
          player.y + player.h >= p.y
        ) {
          player.y = p.y - player.h;
          player.onGround = true;
          player.jumpsLeft = 2;

          if (p.type === 'bouncy') {
            player.vy = -820;
            player.onGround = false;
            player.jumpsLeft = 2;
            player.shake = 6;
            spawnBurst(player.id, player.x + player.w / 2, p.y, '#facc15', 12);
            playSound(audio, 'bounce');
          } else {
            player.vy = 0;
          }

          if (p.checkpoint && !player.activatedCheckpoints.has(p.id)) {
            player.activatedCheckpoints.add(p.id);
            player.checkpoint = { x: p.x + p.w / 2 - player.w / 2, y: p.y - player.h - 10 };
            spawnBurst(player.id, p.x + p.w / 2, p.y - 20, '#4ade80', 14);
            playSound(audio, 'coin');
          }
        }
      }

      // Independent coin pickups!
      for (const coin of coins) {
        if (player.takenCoins.has(coin.id)) continue;
        if (
          Math.hypot(
            player.x + player.w / 2 - coin.x,
            player.y + player.h / 2 - coin.y
          ) < 32
        ) {
          player.takenCoins.add(coin.id);
          player.score += 1;
          spawnBurst(player.id, coin.x, coin.y, '#fde047', 10);
          playSound(audio, 'coin');
        }
      }

      // Reach goal crown!
      if (
        winTimer <= 0 &&
        Math.hypot(player.x + player.w / 2 - goal.x, player.y + player.h - goal.y) < 58
      ) {
        winTimer = 2.0;
        winnerLabel = `${player.label} WINS!`;
        player.score += 10;
        player.shake = 10;
        spawnBurst(player.id, goal.x, goal.y - 45, '#facc15', 24);
        spawnBurst(player.id, goal.x, goal.y - 45, player.color, 24);
        playSound(audio, 'win');
      }

      // Stationary lava splash — restarts ONLY on this player's own screen!
      if (player.y + player.h > lavaY + 8) {
        spawnBurst(player.id, player.x + player.w / 2, lavaY, '#fb923c', 16);
        player.shake = 10;
        player.x = player.checkpoint.x;
        player.y = player.checkpoint.y;
        player.vx = 0;
        player.vy = -180;
        player.jumpsLeft = 2;
      }

      // Independent camera follow for this player's half of the screen!
      const targetCam = Math.max(0, player.x - halfW * 0.35);
      player.cameraX += (targetCam - player.cameraX) * Math.min(1, step * 8);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life += step;
      if (pt.life >= pt.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * step;
      pt.y += pt.vy * step;
      pt.vy += 520 * step;
    }
  }

  function drawHero(c, p, ghost = false) {
    c.save();
    if (ghost) c.globalAlpha = 0.45;
    c.translate(p.x + p.w / 2, p.y + p.h / 2);
    c.scale(p.dir, 1);
    c.fillStyle = p.color;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 10);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(5, -6, 5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.arc(7, -6, 2.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = p.bandColor;
    c.fillRect(-p.w / 2, -13, p.w, 5);
    c.restore();
  }

  function renderViewport(c, viewPlayer, vx, vw) {
    c.save();
    c.beginPath();
    c.rect(vx, 0, vw, height);
    c.clip();
    c.translate(vx, 0);

    // Sky gradient
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, viewPlayer.id === 1 ? '#1e1b4b' : '#3b0764');
    sky.addColorStop(0.55, viewPlayer.id === 1 ? '#312e81' : '#581c87');
    sky.addColorStop(1, '#7c2d12');
    c.fillStyle = sky;
    c.fillRect(0, 0, vw, height);

    if (viewPlayer.shake > 0.2) {
      c.translate(rand(-viewPlayer.shake, viewPlayer.shake), rand(-viewPlayer.shake, viewPlayer.shake));
    }

    const camX = viewPlayer.cameraX;

    // Stars
    c.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 173 - camX * 0.15) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const sy = (i * 89) % (height * 0.6);
      c.beginPath();
      c.arc(sx, sy, (i % 3) + 1.1, 0, Math.PI * 2);
      c.fill();
    }

    c.save();
    c.translate(-camX, 0);

    // Platforms
    for (const p of platforms) {
      if (p.x + p.w < camX - 60 || p.x > camX + vw + 60) continue;
      c.fillStyle = p.color;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(p.x, p.y, p.w, p.h, 10);
      c.fill();
      c.stroke();

      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath();
      c.roundRect(p.x + 6, p.y + 4, p.w - 12, 6, 3);
      c.fill();

      if (p.type === 'bouncy') {
        c.fillStyle = '#0f172a';
        c.font = 'bold 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('▲ BOUNCE ▲', p.x + p.w / 2, p.y + 18);
      }

      if (p.checkpoint && p.type === 'checkpoint') {
        const active = viewPlayer.activatedCheckpoints.has(p.id);
        c.fillStyle = '#ffffff';
        c.fillRect(p.x + p.w / 2 - 2, p.y - 42, 4, 42);
        c.fillStyle = active ? '#4ade80' : '#94a3b8';
        c.beginPath();
        c.moveTo(p.x + p.w / 2 + 2, p.y - 42);
        c.lineTo(p.x + p.w / 2 + 28, p.y - 31);
        c.lineTo(p.x + p.w / 2 + 2, p.y - 20);
        c.closePath();
        c.fill();
      }
    }

    // Goal Crown Flag
    c.fillStyle = '#fef08a';
    c.fillRect(goal.x - 4, goal.y - 96, 8, 96);
    c.font = '44px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('👑', goal.x, goal.y - 108 + Math.sin(time * 5) * 6);

    // Coins (independent per player!)
    for (const coin of coins) {
      if (viewPlayer.takenCoins.has(coin.id)) continue;
      if (coin.x < camX - 40 || coin.x > camX + vw + 40) continue;
      const bob = Math.sin(time * 6 + coin.x * 0.05) * 5;
      c.fillStyle = '#facc15';
      c.strokeStyle = '#92400e';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(coin.x, coin.y + bob, coin.r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(coin.x - 3, coin.y + bob - 3, 4, 0, Math.PI * 2);
      c.fill();
    }

    // Draw other player softly as a friendly ghost if nearby, and this player bright!
    const other = players[viewPlayer.id === 1 ? 1 : 0];
    if (other.x > camX - 60 && other.x < camX + vw + 60) {
      drawHero(c, other, true);
    }
    drawHero(c, viewPlayer, false);

    // Particles
    for (const pt of particles) {
      if (pt.playerId !== viewPlayer.id) continue;
      const a = 1 - pt.life / pt.maxLife;
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    c.restore();

    // Rising Bubbling Lava floor (rises HIGHER every fall!)
    const lavaY = Math.max(0, height - 42 - viewPlayer.lavaRise);
    c.fillStyle = '#f97316';
    c.beginPath();
    c.moveTo(0, height);
    for (let x = 0; x <= vw + 24; x += 24) {
      const wy = lavaY + Math.sin(time * 5 + (x + camX) * 0.03) * 6;
      c.lineTo(x, wy);
    }
    c.lineTo(vw, height);
    c.closePath();
    c.fill();

    c.fillStyle = '#fde047';
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 110 + time * 30) % (vw + 60)) - 30;
      const by = lavaY + 12 + Math.sin(time * 4 + i * 2) * 8;
      c.beginPath();
      c.arc(bx, by, 5 + (i % 3) * 2.5, 0, Math.PI * 2);
      c.fill();
    }

    if (viewPlayer.eliminated) {
      c.save();
      c.fillStyle = 'rgba(127, 29, 29, 0.72)';
      c.fillRect(0, 0, vw, height);
      c.font = '900 28px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#fef08a';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 6;
      c.strokeText('🌋 LAVA GOT YOU!', vw / 2, height * 0.45);
      c.fillText('🌋 LAVA GOT YOU!', vw / 2, height * 0.45);
      c.font = 'bold 16px system-ui, sans-serif';
      c.fillStyle = '#ffffff';
      c.fillText('Press R or Reset to retry', vw / 2, height * 0.54);
      c.restore();
    }

    // Per-screen HUD pill
    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.72)';
    c.strokeStyle = viewPlayer.color;
    c.lineWidth = 2.5;
    const progress = Math.min(100, Math.round((viewPlayer.x / Math.max(1, goal.x)) * 100));
    const hud = `${viewPlayer.label} • ${progress}% • ⭐${viewPlayer.score}`;
    c.font = 'bold 16px system-ui, -apple-system, sans-serif';
    const pw = Math.min(vw - 24, Math.max(170, c.measureText(hud).width + 28));
    c.beginPath();
    c.roundRect((vw - pw) / 2, 12, pw, 34, 17);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(hud, vw / 2, 29);
    c.restore();

    c.restore();
  }

  function render(c) {
    const halfW = width / 2;
    renderViewport(c, players[0], 0, halfW);
    renderViewport(c, players[1], halfW, halfW);

    // Center glowing divider line
    c.save();
    c.fillStyle = '#fef08a';
    c.fillRect(halfW - 2, 0, 4, height);
    c.restore();

    // Win banner across the center
    if (winTimer > 0) {
      c.save();
      c.font = '900 42px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 8;
      c.strokeText(`🎉 ${winnerLabel} 🎉`, width / 2, height * 0.34);
      c.fillStyle = '#facc15';
      c.fillText(`🎉 ${winnerLabel} 🎉`, width / 2, height * 0.34);
      c.restore();
    }
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  return { update, render, resize, reset };
}
