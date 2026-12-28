export const meta = {
  id: 'bouncing-monsters',
  name: 'Bouncing Monsters',
  icon: '👾',
  blurb: 'Wild, out-of-control bouncing monsters that bonk everything!',
  accent: '#c084fc',
  authors: ['Archie'],
  category: 'sandboxes',
  order: 13,
};

const MAX_MONSTERS = 36;
const MAX_PARTICLES = 120;

const PALETTES = [
  { body: '#a855f7', belly: '#e9d5ff', horn: '#facc15', eye: '#fef08a' },
  { body: '#22c55e', belly: '#bbf7d0', horn: '#f97316', eye: '#ffffff' },
  { body: '#f97316', belly: '#fed7aa', horn: '#38bdf8', eye: '#ffffff' },
  { body: '#ec4899', belly: '#fbcfe8', horn: '#a3e635', eye: '#ffffff' },
  { body: '#3b82f6', belly: '#bfdbfe', horn: '#f43f5e', eye: '#fef08a' },
  { body: '#eab308', belly: '#fef08a', horn: '#a855f7', eye: '#ffffff' },
];

const CHAOS_EVENTS = [
  { label: 'UPSIDE DOWN!', color: '#38bdf8', gravity: -900 },
  { label: 'SUPER BOUNCE!', color: '#facc15', gravity: 850 },
  { label: 'MEGA BONK!', color: '#f43f5e', gravity: 650 },
  { label: 'FLOATY TIME!', color: '#a855f7', gravity: 180 },
  { label: 'BONK QUAKE!', color: '#22c55e', gravity: 1100 },
];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function playBoing(audio, pitch = 1) {
  if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    const base = rand(160, 320) * pitch;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.7, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(audio.compressor);
    osc.start(now);
    osc.stop(now + 0.25);
  } catch {
    // Ignore audio glitches if context isn't ready
  }
}

function createMonster(w, h, x, y) {
  const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
  const r = rand(26, 48);
  return {
    x: x ?? rand(r + 20, Math.max(r + 21, w - r - 20)),
    y: y ?? rand(r + 60, Math.max(r + 61, h * 0.55)),
    vx: rand(-340, 340),
    vy: rand(-260, 120),
    r,
    baseR: r,
    angle: rand(0, Math.PI * 2),
    spin: rand(-5, 5),
    squashX: 1,
    squashY: 1,
    palette,
    eyes: Math.random() < 0.35 ? 1 : Math.random() < 0.75 ? 2 : 3,
    horns: Math.random() < 0.65 ? 2 : 1,
    mouthType: Math.floor(Math.random() * 3),
    wobblePhase: rand(0, Math.PI * 2),
    dizzyTimer: 0,
    pupilX: 0,
    pupilY: 0,
  };
}

export function mount(ctx) {
  let width = ctx.width || 800;
  let height = ctx.height || 600;
  const audio = ctx.audio;

  let monsters = [];
  let particles = [];
  let gravity = 760;
  let shake = 0;
  let chaosTimer = 4.5;
  let bannerText = '';
  let bannerColor = '#facc15';
  let bannerTimer = 0;
  let bonkCount = 0;
  let hueShift = 0;
  let lastSoundTime = 0;
  let time = 0;
  const keys = new Set();

  // Two controllable immortal Kings: P1 (WASD) and P2 (Arrows)!
  function makeKing(id, label, x, bodyColor, capeColor, headColor) {
    return {
      id,
      label,
      x,
      y: height * 0.65,
      vx: 0,
      vy: 0,
      r: 34,
      dir: id === 1 ? 1 : -1,
      bodyColor,
      capeColor,
      headColor,
      shieldFlash: 0,
      dragging: false,
    };
  }

  const kings = [
    makeKing(1, 'P1 WASD (∞ HP)', width * 0.35, '#2563eb', '#dc2626', '#fde68a'),
    makeKing(2, 'P2 ARROWS (∞ HP)', width * 0.65, '#16a34a', '#9333ea', '#86efac'),
  ];
  let draggedKing = null;

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(80, 320);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: rand(5, 13),
        color: i % 2 === 0 ? color : '#fef08a',
        life: 0,
        maxLife: rand(0.35, 0.75),
        shape: Math.random() < 0.5 ? 'circle' : 'star',
      });
    }
  }

  function triggerChaos(forcedEvent) {
    const ev =
      forcedEvent || CHAOS_EVENTS[Math.floor(Math.random() * CHAOS_EVENTS.length)];
    gravity = ev.gravity;
    bannerText = ev.label;
    bannerColor = ev.color;
    bannerTimer = 1.8;
    shake = Math.min(22, shake + 14);
    chaosTimer = rand(3.5, 6.0);

    for (const m of monsters) {
      m.vx += rand(-460, 460);
      m.vy += ev.label === 'UPSIDE DOWN!' ? rand(-550, -250) : rand(-520, 260);
      m.spin = rand(-10, 10);
      m.dizzyTimer = rand(0.4, 1.0);
      const scale = ev.label === 'MEGA BONK!' ? rand(0.75, 1.45) : rand(0.85, 1.2);
      m.r = Math.max(22, Math.min(62, m.baseR * scale));
    }

    if (monsters.length < MAX_MONSTERS) {
      const m = createMonster(width, height);
      monsters.push(m);
      spawnBurst(m.x, m.y, m.palette.body, 12);
    }

    playBoing(audio, 1.25);
  }

  function spawnAt(x, y) {
    audio?.unlock?.();
    if (monsters.length >= MAX_MONSTERS) {
      // Remove oldest monster with a big pop!
      const old = monsters.shift();
      spawnBurst(old.x, old.y, old.palette.body, 14);
    }
    const m = createMonster(width, height, x, y);
    m.vx = rand(-420, 420);
    m.vy = rand(-520, -160);
    monsters.push(m);
    bonkCount += 1;
    shake = Math.min(18, shake + 7);
    spawnBurst(x, y, m.palette.body, 12);
    playBoing(audio, 1.0 + Math.random() * 0.4);
  }

  function reset() {
    monsters = [];
    particles = [];
    gravity = 760;
    shake = 0;
    chaosTimer = 4.0;
    bannerText = 'OH NO! MONSTERS!';
    bannerColor = '#facc15';
    bannerTimer = 1.6;
    bonkCount = 0;
    for (let i = 0; i < 8; i++) {
      monsters.push(createMonster(width, height));
    }
    kings[0].x = width * 0.35;
    kings[0].y = height * 0.65;
    kings[0].vx = 0;
    kings[0].vy = 0;
    kings[0].shieldFlash = 0;
    kings[0].dragging = false;

    kings[1].x = width * 0.65;
    kings[1].y = height * 0.65;
    kings[1].vx = 0;
    kings[1].vy = 0;
    kings[1].shieldFlash = 0;
    kings[1].dragging = false;
    draggedKing = null;
  }

  function onPointerDown(e) {
    const rect = ctx.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Grab either King if you tap right on them!
    for (const k of kings) {
      if (Math.hypot(x - k.x, y - k.y) <= k.r + 18) {
        audio?.unlock?.();
        k.dragging = true;
        k.vx = 0;
        k.vy = 0;
        draggedKing = k;
        return;
      }
    }

    // Big chaos button hit area at bottom center
    const btnW = Math.min(240, width * 0.55);
    const btnH = 56;
    const btnX = (width - btnW) / 2;
    const btnY = height - btnH - 22;
    if (x >= btnX && x <= btnX + btnW && y >= btnY && y <= btnY + btnH) {
      audio?.unlock?.();
      triggerChaos();
      bonkCount += 5;
      return;
    }

    // Otherwise spawn a wild monster AND nudge nearby monsters!
    spawnAt(x, y);
    for (const m of monsters) {
      const dx = m.x - x;
      const dy = m.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 240) {
        const force = (1 - dist / 240) * 520;
        m.vx += (dx / dist) * force;
        m.vy += (dy / dist) * force - 140;
        m.dizzyTimer = 0.5;
      }
    }
  }

  function onPointerMove(e) {
    if (!draggedKing) return;
    const rect = ctx.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    draggedKing.vx = (x - draggedKing.x) * 8;
    draggedKing.vy = (y - draggedKing.y) * 8;
    if (Math.abs(draggedKing.vx) > 10) draggedKing.dir = draggedKing.vx > 0 ? 1 : -1;
    draggedKing.x = Math.max(draggedKing.r, Math.min(width - draggedKing.r, x));
    draggedKing.y = Math.max(54 + draggedKing.r, Math.min(height - draggedKing.r, y));
  }

  function onPointerUp() {
    if (draggedKing) {
      draggedKing.dragging = false;
      draggedKing = null;
    }
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (
      k === 'arrowup' ||
      k === 'arrowdown' ||
      k === 'arrowleft' ||
      k === 'arrowright' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      audio?.unlock?.();
      triggerChaos();
      bonkCount += 3;
    } else if (
      k !== 'w' &&
      k !== 'a' &&
      k !== 's' &&
      k !== 'd' &&
      e.key.length === 1
    ) {
      audio?.unlock?.();
      spawnAt(rand(60, width - 60), rand(80, height * 0.6));
    }
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  ctx.canvas.addEventListener('pointerdown', onPointerDown, { signal: ctx.signal });
  window.addEventListener('pointermove', onPointerMove, { signal: ctx.signal });
  window.addEventListener('pointerup', onPointerUp, { signal: ctx.signal });
  window.addEventListener('keydown', onKeyDown, { signal: ctx.signal });
  window.addEventListener('keyup', onKeyUp, { signal: ctx.signal });

  reset();

  function update(dt) {
    const step = Math.min(dt, 0.04);
    time += step;
    hueShift = (hueShift + step * 18) % 360;
    shake = Math.max(0, shake - step * 36);

    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - step);

    chaosTimer -= step;
    if (chaosTimer <= 0) {
      triggerChaos();
    }

    // Update both immortal controllable Kings!
    for (const k of kings) {
      k.shieldFlash = Math.max(0, k.shieldFlash - step * 3);
      if (!k.dragging) {
        let mx = 0;
        let my = 0;
        if (k.id === 1) {
          if (keys.has('a')) mx -= 1;
          if (keys.has('d')) mx += 1;
          if (keys.has('w')) my -= 1;
          if (keys.has('s')) my += 1;
        } else {
          if (keys.has('arrowleft')) mx -= 1;
          if (keys.has('arrowright')) mx += 1;
          if (keys.has('arrowup')) my -= 1;
          if (keys.has('arrowdown')) my += 1;
        }
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          k.vx += (mx / len) * 1800 * step;
          k.vy += (my / len) * 1800 * step;
          if (mx !== 0) k.dir = mx > 0 ? 1 : -1;
        }
        k.vx *= Math.pow(0.08, step);
        k.vy *= Math.pow(0.08, step);
        k.x += k.vx * step;
        k.y += k.vy * step;
        k.x = Math.max(k.r, Math.min(width - k.r, k.x));
        k.y = Math.max(54 + k.r, Math.min(height - k.r, k.y));
      }
    }

    // Update monsters
    for (const m of monsters) {
      m.wobblePhase += step * 8;
      m.dizzyTimer = Math.max(0, m.dizzyTimer - step);

      // Random rogue wobble so you can't predict them!
      if (Math.random() < step * 1.4) {
        m.vx += rand(-180, 180);
        m.vy += rand(-220, 60);
      }

      m.vy += gravity * step;
      m.x += m.vx * step;
      m.y += m.vy * step;
      m.angle += m.spin * step;

      // Air cap so nothing explodes infinitely
      const maxSpd = 920;
      const spd = Math.hypot(m.vx, m.vy);
      if (spd > maxSpd) {
        m.vx = (m.vx / spd) * maxSpd;
        m.vy = (m.vy / spd) * maxSpd;
      }

      // Wall bounces with squash & stretch
      const bounce = 0.96;
      if (m.x - m.r < 0) {
        m.x = m.r;
        m.vx = Math.abs(m.vx) * bounce + rand(20, 110);
        m.squashX = 0.68;
        m.squashY = 1.32;
        m.spin = rand(-8, 8);
        bonkCount += 1;
        shake = Math.min(18, shake + 3);
        spawnBurst(m.x - m.r, m.y, m.palette.body, 4);
      } else if (m.x + m.r > width) {
        m.x = width - m.r;
        m.vx = -Math.abs(m.vx) * bounce - rand(20, 110);
        m.squashX = 0.68;
        m.squashY = 1.32;
        m.spin = rand(-8, 8);
        bonkCount += 1;
        shake = Math.min(18, shake + 3);
        spawnBurst(m.x + m.r, m.y, m.palette.body, 4);
      }

      if (m.y - m.r < 54) {
        m.y = 54 + m.r;
        m.vy = Math.abs(m.vy) * bounce + rand(30, 120);
        m.squashX = 1.32;
        m.squashY = 0.68;
        bonkCount += 1;
        spawnBurst(m.x, m.y - m.r, m.palette.body, 4);
      } else if (m.y + m.r > height) {
        m.y = height - m.r;
        m.vy = -Math.max(260, Math.abs(m.vy) * bounce + rand(40, 140));
        m.vx += rand(-70, 70);
        m.squashX = 1.35;
        m.squashY = 0.65;
        m.spin = rand(-9, 9);
        bonkCount += 1;
        shake = Math.min(18, shake + 3.5);
        spawnBurst(m.x, height - 4, m.palette.body, 5);
        if (time - lastSoundTime > 0.14) {
          lastSoundTime = time;
          playBoing(audio, rand(0.75, 1.3));
        }
      }

      // Spring back squash & stretch
      m.squashX += (1 - m.squashX) * Math.min(1, step * 12);
      m.squashY += (1 - m.squashY) * Math.min(1, step * 12);

      // Googly eyes lag behind velocity
      m.pupilX = Math.max(-1, Math.min(1, m.vx / 400));
      m.pupilY = Math.max(-1, Math.min(1, m.vy / 400));

      // Bonk off both immortal Kings! They NEVER take damage!
      for (const k of kings) {
        const kdx = m.x - k.x;
        const kdy = m.y - k.y;
        const kdist = Math.hypot(kdx, kdy) || 0.001;
        const kMin = m.r + k.r + 4;
        if (kdist < kMin) {
          const nx = kdx / kdist;
          const ny = kdy / kdist;
          m.x = k.x + nx * kMin;
          m.y = k.y + ny * kMin;
          m.vx = nx * 560 + k.vx * 0.6;
          m.vy = ny * 560 + k.vy * 0.6 - 120;
          m.dizzyTimer = 0.7;
          m.squashX = 1.38;
          m.squashY = 0.62;
          k.shieldFlash = 1;
          bonkCount += 1;
          spawnBurst(k.x + nx * k.r, k.y + ny * k.r, '#facc15', 7);
          if (time - lastSoundTime > 0.14) {
            lastSoundTime = time;
            playBoing(audio, 1.45);
          }
        }
      }
    }

    // Monster-to-monster bonks!
    for (let i = 0; i < monsters.length; i++) {
      for (let j = i + 1; j < monsters.length; j++) {
        const a = monsters[i];
        const b = monsters[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.r + b.r;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.52;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const kick = 310;
          a.vx -= nx * kick;
          a.vy -= ny * kick;
          b.vx += nx * kick;
          b.vy += ny * kick;
          a.squashX = 1.28;
          a.squashY = 0.72;
          b.squashX = 1.28;
          b.squashY = 0.72;
          a.dizzyTimer = 0.35;
          b.dizzyTimer = 0.35;
          bonkCount += 1;
          shake = Math.min(18, shake + 2.5);
          spawnBurst((a.x + b.x) / 2, (a.y + b.y) / 2, a.palette.horn, 4);
          if (time - lastSoundTime > 0.16) {
            lastSoundTime = time;
            playBoing(audio, rand(0.9, 1.55));
          }
        }
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += step;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.vy += 420 * step;
    }
  }

  function drawMonster(c, m) {
    c.save();
    c.translate(m.x, m.y);
    c.rotate(m.angle * 0.28 + Math.sin(m.wobblePhase) * 0.08);
    c.scale(m.squashX, m.squashY);

    // Horns
    c.fillStyle = m.palette.horn;
    if (m.horns === 2) {
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(side * m.r * 0.28, -m.r * 0.75);
        c.lineTo(side * m.r * 0.65, -m.r * 1.28);
        c.lineTo(side * m.r * 0.72, -m.r * 0.55);
        c.closePath();
        c.fill();
      }
    } else {
      c.beginPath();
      c.moveTo(-m.r * 0.24, -m.r * 0.8);
      c.lineTo(0, -m.r * 1.38);
      c.lineTo(m.r * 0.24, -m.r * 0.8);
      c.closePath();
      c.fill();
    }

    // Fuzzy body
    c.fillStyle = m.palette.body;
    c.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, m.r, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Belly spot
    c.fillStyle = m.palette.belly;
    c.globalAlpha = 0.82;
    c.beginPath();
    c.ellipse(0, m.r * 0.28, m.r * 0.56, m.r * 0.42, 0, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;

    // Googly eyes
    const eyeY = -m.r * 0.16;
    const eyeR = m.eyes === 1 ? m.r * 0.34 : m.eyes === 2 ? m.r * 0.25 : m.r * 0.19;
    const eyePositions =
      m.eyes === 1
        ? [0]
        : m.eyes === 2
        ? [-m.r * 0.32, m.r * 0.32]
        : [-m.r * 0.38, 0, m.r * 0.38];

    for (const ex of eyePositions) {
      c.fillStyle = m.palette.eye;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Pupil
      c.fillStyle = m.dizzyTimer > 0 ? '#ef4444' : '#0f172a';
      c.beginPath();
      c.arc(
        ex + m.pupilX * eyeR * 0.42,
        eyeY + m.pupilY * eyeR * 0.42,
        eyeR * 0.45,
        0,
        Math.PI * 2
      );
      c.fill();

      // Shine
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(
        ex + m.pupilX * eyeR * 0.3 - eyeR * 0.15,
        eyeY + m.pupilY * eyeR * 0.3 - eyeR * 0.15,
        eyeR * 0.18,
        0,
        Math.PI * 2
      );
      c.fill();
    }

    // Silly mouth
    c.strokeStyle = '#0f172a';
    c.fillStyle = '#450a0a';
    c.lineWidth = 3;
    if (m.mouthType === 0) {
      c.beginPath();
      c.arc(0, m.r * 0.18, m.r * 0.32, 0.1, Math.PI - 0.1);
      c.fill();
      c.stroke();
      // Little tooth
      c.fillStyle = '#ffffff';
      c.fillRect(-m.r * 0.12, m.r * 0.18, m.r * 0.14, m.r * 0.14);
    } else if (m.mouthType === 1) {
      c.beginPath();
      c.ellipse(0, m.r * 0.3, m.r * 0.2, m.r * 0.24, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(-m.r * 0.28, m.r * 0.28);
      c.quadraticCurveTo(0, m.r * 0.56, m.r * 0.28, m.r * 0.28);
      c.stroke();
    }

    c.restore();
  }

  function render(c) {
    c.save();

    // Silly shifting background
    const grad = c.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, `hsl(${(hueShift + 250) % 360}, 62%, 18%)`);
    grad.addColorStop(1, `hsl(${(hueShift + 310) % 360}, 58%, 12%)`);
    c.fillStyle = grad;
    c.fillRect(0, 0, width, height);

    // Wobbly polka dots in background
    c.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let i = 0; i < 12; i++) {
      const dx = ((i * 173 + time * (i % 2 === 0 ? 22 : -18)) % (width + 80)) - 40;
      const dy = ((i * 119 + Math.sin(time + i) * 28) % (height + 80)) - 40;
      c.beginPath();
      c.arc(dx, dy, 18 + (i % 4) * 10, 0, Math.PI * 2);
      c.fill();
    }

    // Screen shake!
    if (shake > 0.2) {
      c.translate(rand(-shake, shake), rand(-shake, shake));
    }

    // Draw particles
    for (const p of particles) {
      const alpha = 1 - p.life / p.maxLife;
      c.globalAlpha = Math.max(0, alpha);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    // Draw monsters
    for (const m of monsters) {
      drawMonster(c, m);
    }

    // Draw both immortal controllable Kings!
    for (const k of kings) {
      c.save();
      c.translate(k.x, k.y);

      // Golden invincible shield ring
      c.save();
      c.strokeStyle = k.shieldFlash > 0.1 ? '#fef08a' : 'rgba(250, 204, 21, 0.55)';
      c.lineWidth = k.shieldFlash > 0.1 ? 6 : 3;
      c.beginPath();
      c.arc(0, 0, k.r + 8 + Math.sin(time * 6 + k.id) * 2, 0, Math.PI * 2);
      c.stroke();
      c.restore();

      c.scale(k.dir, 1);

      // Royal cape
      c.fillStyle = k.capeColor;
      c.beginPath();
      c.moveTo(-10, -8);
      c.quadraticCurveTo(-38 - Math.sin(time * 10 + k.id) * 5, 16, -24, 34);
      c.lineTo(12, 24);
      c.closePath();
      c.fill();

      // Royal armor body
      c.fillStyle = k.bodyColor;
      c.strokeStyle = '#fef08a';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-20, -6, 40, 34, 12);
      c.fill();
      c.stroke();

      // Head
      c.fillStyle = k.headColor;
      c.strokeStyle = '#92400e';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, -18, 17, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Happy eyes & smile
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(-5, -20, 3, 0, Math.PI * 2);
      c.arc(7, -20, 3, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(1, -15, 6, 0.2, Math.PI - 0.2);
      c.stroke();

      // Big sparkling golden crown
      c.fillStyle = '#facc15';
      c.strokeStyle = '#b45309';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-16, -30);
      c.lineTo(-16, -48);
      c.lineTo(-7, -38);
      c.lineTo(0, -52);
      c.lineTo(7, -38);
      c.lineTo(16, -48);
      c.lineTo(16, -30);
      c.closePath();
      c.fill();
      c.stroke();

      c.restore();

      // King label (always upright)
      c.save();
      c.font = '900 13px system-ui, -apple-system, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = '#fef08a';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 4;
      c.strokeText(`👑 ${k.label}`, k.x, k.y - k.r - 26);
      c.fillText(`👑 ${k.label}`, k.x, k.y - k.r - 26);
      c.restore();
    }

    // Top HUD pills
    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.65)';
    c.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    c.lineWidth = 2;
    const pillText = `👾 ${monsters.length}   💥 ${bonkCount} BONKS`;
    c.font = 'bold 20px system-ui, -apple-system, sans-serif';
    const pillW = Math.max(200, c.measureText(pillText).width + 36);
    c.beginPath();
    c.roundRect((width - pillW) / 2, 12, pillW, 38, 19);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(pillText, width / 2, 31);
    c.restore();

    // Chaos banner
    if (bannerTimer > 0) {
      c.save();
      const pop = Math.min(1, bannerTimer * 2.5);
      c.translate(width / 2, height * 0.22);
      c.rotate(Math.sin(time * 24) * 0.06);
      c.scale(0.9 + Math.sin(time * 18) * 0.06, 0.9 + Math.sin(time * 18) * 0.06);
      c.globalAlpha = pop;
      c.font = '900 44px system-ui, -apple-system, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 8;
      c.strokeStyle = '#0f172a';
      c.strokeText(bannerText, 0, 0);
      c.fillStyle = bannerColor;
      c.fillText(bannerText, 0, 0);
      c.restore();
    }

    // Big pulsing CHAOS button at the bottom
    const btnW = Math.min(240, width * 0.55);
    const btnH = 56;
    const btnX = (width - btnW) / 2;
    const btnY = height - btnH - 22;
    const pulse = 1 + Math.sin(time * 7) * 0.04;
    c.save();
    c.translate(btnX + btnW / 2, btnY + btnH / 2);
    c.scale(pulse, pulse);
    c.fillStyle = '#f43f5e';
    c.strokeStyle = '#fef08a';
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 28);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '900 22px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('⚡ MEGA CHAOS! ⚡', 0, 1);
    c.restore();

    c.restore();
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  return { update, render, resize, reset };
}
