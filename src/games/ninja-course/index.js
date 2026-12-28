export const meta = {
  id: 'ninja-course',
  name: 'Ninja Course',
  icon: '🤸',
  blurb: 'Split-screen ninja race with dominoes, climbing walls, springs, lasers & guards!',
  accent: '#34d399',
  authors: ['Rocky', 'Archie'],
  category: 'courses',
  order: 15,
};

const MAX_PARTICLES = 100;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function playBeep(audio, freq, endFreq, dur = 0.14, vol = 0.12) {
  if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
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
  let blocks = []; // Pushable domino crates!
  let walls = []; // Climbable ninja walls!
  let lavaPits = []; // Lava pits beneath spring pads & crumbling blocks!
  let enemies = []; // Bad ninja guards you must defeat!
  let springs = []; // Bouncy spring jump pads!
  let crumbles = []; // Crumbling platforms!
  let lasers = []; // Timed laser gates!
  let pendulums = []; // Swinging wrecking balls!
  let monkeyBars = []; // Kept empty (replaced per Creator request!)
  let spinners = []; // Spinning bumper obstacles
  let stars = [];
  let particles = [];
  let cameraX = 0;
  let shake = 0;
  let time = 0;
  let winTimer = 0;
  let winner = '';
  let trackLength = 2600;
  let floorY = Math.max(360, height - 110);

  const players = [
    {
      id: 1,
      label: 'P1 WASD',
      x: 90,
      y: floorY - 50,
      vx: 0,
      vy: 0,
      w: 28,
      h: 44,
      dir: 1,
      color: '#38bdf8',
      hair: '#facc15',
      onGround: false,
      hanging: false,
      score: 0,
      runPhase: 0,
      cameraX: 0,
    },
    {
      id: 2,
      label: 'P2 ARROWS',
      x: 50,
      y: floorY - 50,
      vx: 0,
      vy: 0,
      w: 28,
      h: 44,
      dir: 1,
      color: '#f472b6',
      hair: '#4ade80',
      onGround: false,
      hanging: false,
      score: 0,
      runPhase: 0,
      cameraX: 0,
    },
  ];

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(80, 260);
      particles.push({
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

  function buildTrack() {
    floorY = Math.max(360, height - 110);
    blocks = [];
    walls = [];
    lavaPits = [];
    enemies = [];
    springs = [];
    crumbles = [];
    lasers = [];
    pendulums = [];
    monkeyBars = [];
    spinners = [];
    stars = [];
    particles = [];
    winTimer = 0;
    winner = '';
    cameraX = 0;

    const dominoColors = ['#f97316', '#eab308', '#22c55e', '#a855f7', '#38bdf8'];

    // 3 repeating epic ninja training zones for a WAY longer, harder course!
    for (let z = 0; z < 3; z++) {
      const base = z * 2400;

      // Pushable Domino Tower Blocks
      for (let i = 0; i < 6; i++) {
        blocks.push({
          x: base + 320 + i * 72,
          y: floorY - 96,
          w: 28,
          h: 96,
          angle: 0,
          angVel: 0,
          toppled: false,
          color: dominoColors[(i + z) % dominoColors.length],
          pushCount: 0,
        });
      }

      // Climbable Ninja Wall right before the monkey bars!
      walls.push({
        x: base + 790,
        y: floorY - 190,
        w: 36,
        h: 190,
      });

      // Lava pit crossed using Bouncy Spring Pads + Crumbling Platforms + Swinging Wrecking Ball!
      lavaPits.push({
        x: base + 835,
        w: 615,
        respawnX: base + 755,
      });
      springs.push({ x: base + 875, y: floorY - 14, w: 68 });
      crumbles.push({ x: base + 995, y: floorY - 135, w: 96, h: 20, state: 'solid', timer: 0 });
      crumbles.push({ x: base + 1140, y: floorY - 170, w: 96, h: 20, state: 'solid', timer: 0 });
      crumbles.push({ x: base + 1290, y: floorY - 125, w: 96, h: 20, state: 'solid', timer: 0 });
      pendulums.push({ px: base + 1190, py: floorY - 340, len: 135, phase: z * 1.4, speed: 2.5 });
      stars.push({ x: base + 1040, y: floorY - 190, taken: false });
      stars.push({ x: base + 1190, y: floorY - 225, taken: false });

      // Timed Laser Gate (blinks ON/OFF every 2 seconds!)
      lasers.push({ x: base + 1495, phase: z * 1.2 });

      // Bad Ninja Guards blocking the path (jump stomp or punch to defeat!)
      for (let g = 0; g < 2; g++) {
        enemies.push({
          id: `${z}-${g}`,
          x: base + 1780 + g * 280,
          minX: base + 1650 + g * 280,
          maxX: base + 1900 + g * 280,
          y: floorY - 42,
          dir: g % 2 === 0 ? -1 : 1,
          hp: 2,
          alive: true,
          hitTimer: 0,
        });
      }

      // Faster Spinning Bumper Obstacles!
      for (let i = 0; i < 4; i++) {
        spinners.push({
          x: base + 1580 + i * 190,
          y: floorY - 82,
          len: 68,
          angle: i * 1.1 + z,
          speed: (i % 2 === 0 ? 1 : -1) * (3.1 + z * 0.35),
        });
      }
    }

    // Bonus stars along the whole long track
    for (let x = 240; x < 7200; x += 280) {
      stars.push({ x, y: floorY - 42, taken: false });
    }

    trackLength = 7400;

    players.forEach((p, idx) => {
      p.x = idx === 0 ? 150 : 38;
      p.y = floorY - p.h;
      p.vx = 0;
      p.vy = 0;
      p.onGround = true;
      p.hanging = false;
    });
  }

  function reset() {
    players[0].score = 0;
    players[1].score = 0;
    buildTrack();
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    const wasDown = keys.has(k);
    keys.add(k);
    if (!wasDown) {
      if (k === 'w' || k === ' ') {
        audio?.unlock?.();
        const p = players[0];
        if (p.onGround || p.hanging) {
          p.vy = -820;
          p.onGround = false;
          p.hanging = false;
          playBeep(audio, 280, 620, 0.14);
        }
      }
      if (k === 'arrowup') {
        audio?.unlock?.();
        const p = players[1];
        if (p.onGround || p.hanging) {
          p.vy = -820;
          p.onGround = false;
          p.hanging = false;
          playBeep(audio, 300, 660, 0.14);
        }
      }
      if (k === 'r') reset();
      // Punch attack to defeat bad ninja guards!
      if (k === 's' || k === 'f') {
        players[0].punchTimer = 0.22;
        playBeep(audio, 240, 110, 0.09);
      }
      if (k === 'arrowdown' || k === 'enter') {
        players[1].punchTimer = 0.22;
        playBeep(audio, 240, 110, 0.09);
      }
    }
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  window.addEventListener('keydown', onKeyDown, { signal: ctx.signal });
  window.addEventListener('keyup', onKeyUp, { signal: ctx.signal });

  buildTrack();

  function update(dt) {
    const step = Math.min(dt, 0.04);
    time += step;
    shake = Math.max(0, shake - step * 32);

    if (winTimer > 0) {
      winTimer -= step;
      if (winTimer <= 0) buildTrack();
    }

    // Spinners
    for (const sp of spinners) {
      sp.angle += sp.speed * step;
    }

    // Pushable domino blocks physics
    for (const b of blocks) {
      if (Math.abs(b.angVel) > 0.01 || Math.abs(b.angle) > 0.02) {
        if (b.angle > 0.08 && b.angle < Math.PI / 2) b.angVel += 6.5 * step;
        if (b.angle < -0.08 && b.angle > -Math.PI / 2) b.angVel -= 6.5 * step;
        b.angle += b.angVel * step;
        b.angVel *= Math.pow(0.25, step);

        if (b.angle >= Math.PI / 2) {
          if (!b.toppled) {
            b.toppled = true;
            shake = Math.min(12, shake + 4);
            spawnBurst(b.x + b.h * 0.6, floorY - 12, b.color, 10);
            playBeep(audio, 190, 85, 0.14, 0.14);
          }
          b.angle = Math.PI / 2;
          b.angVel = 0;
        } else if (b.angle <= -Math.PI / 2) {
          if (!b.toppled) {
            b.toppled = true;
            shake = Math.min(12, shake + 4);
            spawnBurst(b.x - b.h * 0.6, floorY - 12, b.color, 10);
            playBeep(audio, 190, 85, 0.14, 0.14);
          }
          b.angle = -Math.PI / 2;
          b.angVel = 0;
        }
      }
    }

    // Chain-reaction domino toppling!
    for (let i = 0; i < blocks.length; i++) {
      const a = blocks[i];
      if (Math.abs(a.angle) < 0.25) continue;
      for (let j = 0; j < blocks.length; j++) {
        if (i === j) continue;
        const b = blocks[j];
        if (Math.abs(b.angle) > 0.25) continue;
        if (a.angle > 0 && b.x > a.x && b.x - a.x < a.h * 0.95) {
          b.angVel = Math.max(b.angVel, 3.2);
        } else if (a.angle < 0 && b.x < a.x && a.x - b.x < a.h * 0.95) {
          b.angVel = Math.min(b.angVel, -3.2);
        }
      }
    }

    // Update players
    for (const p of players) {
      let mx = 0;
      if (p.id === 1) {
        if (keys.has('a')) mx -= 1;
        if (keys.has('d')) mx += 1;
      } else {
        if (keys.has('arrowleft')) mx -= 1;
        if (keys.has('arrowright')) mx += 1;
      }

      const moveSpd = p.hanging ? 280 : 330;
      p.vx += (mx * moveSpd - p.vx) * Math.min(1, step * 14);
      if (mx !== 0) {
        p.dir = mx > 0 ? 1 : -1;
        p.runPhase += step * 12;
      }

      // Check monkey bar grab OR climbing wall!
      const holdUp = p.id === 1 ? keys.has('w') || keys.has(' ') : keys.has('arrowup');
      p.hanging = false;
      p.climbing = false;
      if (holdUp && p.vy > -180) {
        for (const bar of monkeyBars) {
          if (Math.hypot(p.x + p.w / 2 - bar.x, p.y + 4 - bar.y) < 34) {
            p.hanging = true;
            p.vy = 0;
            p.y = bar.y - 2;
            break;
          }
        }
      }

      if (!p.hanging && holdUp) {
        // Climb up any ninja wall you touch!
        for (const w of walls) {
          if (
            p.x + p.w > w.x - 10 &&
            p.x < w.x + w.w + 10 &&
            p.y + p.h > w.y &&
            p.y < w.y + w.h
          ) {
            p.climbing = true;
            p.vy = -290;
            break;
          }
        }
      }

      if (!p.hanging && !p.climbing) {
        p.vy = Math.min(920, p.vy + 1350 * step);
      }

      const prevBottom = p.y + p.h;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.x = Math.max(10, Math.min(trackLength + 120, p.x));
      p.onGround = false;

      // Stand on top of climbing walls AND block running straight through them!
      for (const w of walls) {
        if (
          p.vy >= 0 &&
          p.x + p.w > w.x + 2 &&
          p.x < w.x + w.w - 2 &&
          prevBottom <= w.y + 18 &&
          p.y + p.h >= w.y
        ) {
          p.y = w.y - p.h;
          p.vy = 0;
          p.onGround = true;
        } else if (
          p.y + p.h > w.y + 10 &&
          p.y < w.y + w.h &&
          p.x + p.w > w.x &&
          p.x < w.x + w.w
        ) {
          if (p.vx > 0) p.x = w.x - p.w;
          else if (p.vx < 0) p.x = w.x + w.w;
          p.vx = 0;
        }
      }

      // Update punch timer
      p.punchTimer = Math.max(0, (p.punchTimer || 0) - step);

      // Lava pit hazard under the monkey bars!
      if (p.y + p.h >= floorY - 4) {
        for (const pit of lavaPits) {
          if (p.x + p.w / 2 > pit.x && p.x + p.w / 2 < pit.x + pit.w) {
            spawnBurst(p.x + p.w / 2, floorY - 6, '#fb923c', 16);
            p.x = pit.respawnX;
            p.y = floorY - p.h - 24;
            p.vx = 0;
            p.vy = -120;
            shake = 6;
            playBeep(audio, 180, 75, 0.16);
            break;
          }
        }
      }

      // Bad Ninja Guards: punch or jump-stomp to defeat them (they block you otherwise!)
      for (const en of enemies) {
        if (!en.alive) continue;
        const dx = p.x + p.w / 2 - en.x;
        const dy = p.y + p.h / 2 - (en.y + 20);
        const hitDist = Math.hypot(dx, dy);

        // Punch defeat
        if (p.punchTimer > 0 && Math.abs(dx) < 62 && Math.abs(dy) < 52 && en.hitTimer <= 0) {
          en.hp -= 1;
          en.hitTimer = 0.25;
          spawnBurst(en.x, en.y + 18, '#ef4444', 12);
          playBeep(audio, 220, 90, 0.12);
          if (en.hp <= 0) {
            en.alive = false;
            p.score += 5;
            spawnBurst(en.x, en.y + 18, '#facc15', 18);
          }
          continue;
        }

        // Jump stomp defeat!
        if (p.vy > 0 && Math.abs(dx) < 32 && p.y + p.h < en.y + 24 && p.y + p.h > en.y - 8) {
          en.hp -= 1;
          en.hitTimer = 0.25;
          p.vy = -560;
          spawnBurst(en.x, en.y + 10, '#facc15', 12);
          playBeep(audio, 320, 620, 0.12);
          if (en.hp <= 0) {
            en.alive = false;
            p.score += 5;
            spawnBurst(en.x, en.y + 18, '#ef4444', 18);
          }
          continue;
        }

        // Otherwise the guard bonks you back!
        if (hitDist < 34 && en.hitTimer <= 0) {
          p.vx = dx < 0 ? -360 : 360;
          p.vy = -220;
          shake = 5;
          playBeep(audio, 160, 90, 0.1);
        }
      }

      if (p.y + p.h >= floorY) {
        p.y = floorY - p.h;
        p.vy = 0;
        p.onGround = true;
      }

      // Push over domino blocks!
      for (const b of blocks) {
        if (b.toppled) continue;
        const dx = p.x + p.w / 2 - (b.x + b.w / 2);
        const dy = p.y + p.h / 2 - (b.y + b.h / 2);
        if (Math.abs(dx) < p.w * 0.5 + b.w * 0.5 + 8 && Math.abs(dy) < p.h * 0.5 + b.h * 0.5) {
          const pushDir = dx < 0 ? 1 : -1;
          b.angVel += pushDir * 8.5 * step * 6;
          if (b.pushCount === 0) {
            b.pushCount = 1;
            p.score += 1;
            spawnBurst(b.x + b.w / 2, b.y + 20, b.color, 6);
          }
        }
      }

      // Spinner bumpers bonk you gently!
      for (const sp of spinners) {
        const bx = sp.x + Math.cos(sp.angle) * sp.len;
        const by = sp.y + Math.sin(sp.angle) * sp.len;
        const bx2 = sp.x - Math.cos(sp.angle) * sp.len;
        const by2 = sp.y - Math.sin(sp.angle) * sp.len;
        for (const [hx, hy] of [
          [bx, by],
          [bx2, by2],
        ]) {
          if (Math.hypot(p.x + p.w / 2 - hx, p.y + p.h / 2 - hy) < 28) {
            p.vx = (p.x + p.w / 2 < sp.x ? -1 : 1) * 340;
            p.vy = -260;
            shake = 5;
            spawnBurst(hx, hy, '#facc15', 8);
            playBeep(audio, 220, 140, 0.12);
          }
        }
      }

      // Bouncy Spring Pads!
      for (const s of springs) {
        if (
          p.vy >= 0 &&
          p.x + p.w > s.x &&
          p.x < s.x + s.w &&
          p.y + p.h >= s.y - 6 &&
          p.y + p.h <= s.y + 24
        ) {
          p.vy = -900;
          p.onGround = false;
          shake = 6;
          spawnBurst(s.x + s.w / 2, s.y, '#facc15', 12);
          playBeep(audio, 240, 760, 0.16);
        }
      }

      // Crumbling Platforms!
      for (const cr of crumbles) {
        if (cr.state === 'gone') continue;
        if (
          p.vy >= 0 &&
          p.x + p.w > cr.x &&
          p.x < cr.x + cr.w &&
          prevBottom <= cr.y + 18 &&
          p.y + p.h >= cr.y
        ) {
          p.y = cr.y - p.h;
          p.vy = 0;
          p.onGround = true;
          if (cr.state === 'solid') {
            cr.state = 'shaking';
            cr.timer = 0.6;
          }
        }
      }

      // Swinging Wrecking Balls!
      for (const pd of pendulums) {
        const ang = Math.sin(time * pd.speed + pd.phase) * 0.9;
        const bx = pd.px + Math.sin(ang) * pd.len;
        const by = pd.py + Math.cos(ang) * pd.len;
        if (Math.hypot(p.x + p.w / 2 - bx, p.y + p.h / 2 - by) < 34) {
          p.vx = Math.cos(ang) > 0 ? -420 : 420;
          p.vy = -340;
          shake = 7;
          spawnBurst(bx, by, '#fb923c', 10);
          playBeep(audio, 180, 90, 0.13);
        }
      }

      // Timed Laser Gates!
      for (const ls of lasers) {
        const active = Math.sin(time * 2.1 + ls.phase) > 0;
        if (active && Math.abs(p.x + p.w / 2 - ls.x) < 18 && p.y + p.h > floorY - 220) {
          p.vx = -380;
          p.vy = -260;
          shake = 6;
          spawnBurst(ls.x, p.y + p.h / 2, '#ef4444', 10);
          playBeep(audio, 260, 120, 0.12);
        }
      }

      // Grab stars!
      for (const st of stars) {
        if (st.taken) continue;
        if (Math.hypot(p.x + p.w / 2 - st.x, p.y + p.h / 2 - st.y) < 30) {
          st.taken = true;
          p.score += 1;
          spawnBurst(st.x, st.y, '#fde047', 10);
          playBeep(audio, 620, 980, 0.12);
        }
      }

      // Reach trophy!
      if (winTimer <= 0 && p.x >= trackLength - 30) {
        winTimer = 2.4;
        winner = `${p.label} WINS!`;
        p.score += 10;
        shake = 10;
        spawnBurst(trackLength, floorY - 70, '#facc15', 26);
        spawnBurst(trackLength, floorY - 70, p.color, 26);
        playBeep(audio, 440, 880, 0.35, 0.18);
      }
    }

    // Independent camera per player for split-screen!
    const halfW = width / 2;
    for (const p of players) {
      const targetCam = Math.max(0, Math.min(trackLength - halfW * 0.65, p.x - halfW * 0.35));
      p.cameraX += (targetCam - p.cameraX) * Math.min(1, step * 7);
    }

    // Update crumbling platforms
    for (const cr of crumbles) {
      if (cr.state === 'shaking') {
        cr.timer -= step;
        if (cr.timer <= 0) {
          cr.state = 'gone';
          cr.timer = 2.4;
          spawnBurst(cr.x + cr.w / 2, cr.y, '#94a3b8', 10);
        }
      } else if (cr.state === 'gone') {
        cr.timer -= step;
        if (cr.timer <= 0) cr.state = 'solid';
      }
    }

    // Update enemies patrol
    for (const en of enemies) {
      if (!en.alive) continue;
      en.hitTimer = Math.max(0, en.hitTimer - step);
      en.x += en.dir * 85 * step;
      if (en.x < en.minX) {
        en.x = en.minX;
        en.dir = 1;
      } else if (en.x > en.maxX) {
        en.x = en.maxX;
        en.dir = -1;
      }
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
      pt.vy += 480 * step;
    }
  }

  function drawAvatar(c, p) {
    c.save();
    c.translate(p.x + p.w / 2, p.y + p.h / 2);
    c.scale(p.dir, 1);

    const swing = p.onGround ? Math.sin(p.runPhase) * 6 : 4;

    // Legs
    c.strokeStyle = '#0f172a';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-4, 10);
    c.lineTo(-4 + swing, 21);
    c.moveTo(4, 10);
    c.lineTo(4 - swing, 21);
    c.stroke();

    // Arms (raised when hanging on monkey bars!)
    c.beginPath();
    if (p.hanging) {
      c.moveTo(-6, -4);
      c.lineTo(-8, -22);
      c.moveTo(6, -4);
      c.lineTo(8, -22);
    } else {
      c.moveTo(-6, -2);
      c.lineTo(-10 - swing * 0.6, 8);
      c.moveTo(6, -2);
      c.lineTo(10 + swing * 0.6, 8);
    }
    c.stroke();

    // Body
    c.fillStyle = p.color;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 2.5;
    c.beginPath();
    c.roundRect(-11, -8, 22, 22, 7);
    c.fill();
    c.stroke();

    // Head
    c.fillStyle = '#fde68a';
    c.beginPath();
    c.arc(0, -16, 11, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Ninja headband!
    c.fillStyle = p.hair;
    c.fillRect(-11, -22, 22, 5);

    // Eyes
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.arc(4, -15, 2.2, 0, Math.PI * 2);
    c.fill();

    c.restore();

    // Label
    c.save();
    c.font = 'bold 12px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = p.id === 1 ? '#fef08a' : '#fbcfe8';
    c.strokeStyle = '#0f172a';
    c.lineWidth = 3;
    c.strokeText(p.label, p.x + p.w / 2, p.y - 24);
    c.fillText(p.label, p.x + p.w / 2, p.y - 24);
    c.restore();
  }

  function renderViewport(c, vp, vx, vw) {
    c.save();
    c.beginPath();
    c.rect(vx, 0, vw, height);
    c.clip();
    c.translate(vx, 0);

    // Bright outdoor obstacle-course sky
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, vp.id === 1 ? '#0ea5e9' : '#7c3aed');
    sky.addColorStop(0.7, vp.id === 1 ? '#bae6fd' : '#fbcfe8');
    sky.addColorStop(1, '#dcfce7');
    c.fillStyle = sky;
    c.fillRect(0, 0, vw, height);

    if (shake > 0.2) {
      c.translate(rand(-shake, shake), rand(-shake, shake));
    }

    const camX = vp.cameraX;

    // Clouds
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 290 - camX * 0.2) % (vw + 200) + vw + 200) % (vw + 200) - 80;
      const cy = 70 + (i % 3) * 40;
      c.beginPath();
      c.arc(cx, cy, 26, 0, Math.PI * 2);
      c.arc(cx + 24, cy - 8, 22, 0, Math.PI * 2);
      c.arc(cx + 46, cy + 2, 20, 0, Math.PI * 2);
      c.fill();
    }

    c.save();
    c.translate(-camX, 0);

    // Grass & track floor
    c.fillStyle = '#22c55e';
    c.fillRect(-100, floorY, trackLength + 500, 18);
    c.fillStyle = '#15803d';
    c.fillRect(-100, floorY + 18, trackLength + 500, height - floorY);

    // Bubbling Lava Pits beneath the Monkey Bars!
    for (const pit of lavaPits) {
      if (pit.x + pit.w < camX - 60 || pit.x > camX + vw + 60) continue;
      c.fillStyle = '#f97316';
      c.fillRect(pit.x, floorY - 4, pit.w, 26);
      c.fillStyle = '#fde047';
      for (let lx = pit.x + 20; lx < pit.x + pit.w - 15; lx += 44) {
        const bob = Math.sin(time * 6 + lx * 0.05) * 4;
        c.beginPath();
        c.arc(lx, floorY + 4 + bob, 6, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Bad Ninja Guards!
    for (const en of enemies) {
      if (!en.alive || en.x < camX - 60 || en.x > camX + vw + 60) continue;
      c.save();
      c.translate(en.x, en.y + 20);
      c.scale(en.dir, 1);
      c.fillStyle = en.hitTimer > 0 ? '#fef08a' : '#b91c1c';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(-14, -10, 28, 30, 8);
      c.fill();
      c.stroke();
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(0, -18, 12, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ef4444';
      c.fillRect(-12, -23, 24, 5);
      c.fillStyle = '#fef08a';
      c.fillRect(2, -19, 8, 4);
      c.restore();
      // Tiny HP dots
      for (let h = 0; h < en.hp; h++) {
        c.fillStyle = '#ef4444';
        c.beginPath();
        c.arc(en.x - 6 + h * 12, en.y - 18, 4, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Climbable Ninja Walls
    for (const w of walls) {
      if (w.x + w.w < camX - 60 || w.x > camX + vw + 60) continue;
      c.fillStyle = '#b45309';
      c.strokeStyle = '#451a03';
      c.lineWidth = 3;
      c.fillRect(w.x, w.y, w.w, w.h);
      c.strokeRect(w.x, w.y, w.w, w.h);
      // Colorful climbing grip holds
      for (let gy = w.y + 18; gy < w.y + w.h - 10; gy += 28) {
        c.fillStyle = gy % 56 === 0 ? '#facc15' : '#38bdf8';
        c.beginPath();
        c.arc(w.x + 10, gy, 4, 0, Math.PI * 2);
        c.arc(w.x + w.w - 10, gy + 12, 4, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Monkey Bar frames
    if (monkeyBars.length > 0) {
      for (const bar of monkeyBars) {
        if (bar.x < camX - 80 || bar.x > camX + vw + 80) continue;
        c.fillStyle = '#334155';
        c.fillRect(bar.x - 4, bar.y - 26, 8, 26);
        c.fillStyle = '#facc15';
        c.strokeStyle = '#92400e';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(bar.x, bar.y, bar.r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }

    // Bouncy Spring Pads
    for (const s of springs) {
      if (s.x + s.w < camX - 60 || s.x > camX + vw + 60) continue;
      c.fillStyle = '#facc15';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(s.x, s.y, s.w, 16, 6);
      c.fill();
      c.stroke();
      c.fillStyle = '#0f172a';
      c.font = 'bold 11px sans-serif';
      c.textAlign = 'center';
      c.fillText('▲ BOING ▲', s.x + s.w / 2, s.y + 12);
    }

    // Crumbling Platforms
    for (const cr of crumbles) {
      if (cr.state === 'gone' || cr.x + cr.w < camX - 60 || cr.x > camX + vw + 60) continue;
      const jitter = cr.state === 'shaking' ? rand(-3, 3) : 0;
      c.fillStyle = cr.state === 'shaking' ? '#fb923c' : '#cbd5e1';
      c.strokeStyle = '#334155';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(cr.x + jitter, cr.y, cr.w, cr.h, 6);
      c.fill();
      c.stroke();
    }

    // Swinging Wrecking Balls
    for (const pd of pendulums) {
      if (pd.px < camX - 180 || pd.px > camX + vw + 180) continue;
      const ang = Math.sin(time * pd.speed + pd.phase) * 0.9;
      const bx = pd.px + Math.sin(ang) * pd.len;
      const by = pd.py + Math.cos(ang) * pd.len;
      c.strokeStyle = '#334155';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(pd.px, pd.py);
      c.lineTo(bx, by);
      c.stroke();
      c.fillStyle = '#ef4444';
      c.strokeStyle = '#fef08a';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(bx, by, 22, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    // Timed Laser Gates
    for (const ls of lasers) {
      if (ls.x < camX - 60 || ls.x > camX + vw + 60) continue;
      const active = Math.sin(time * 2.1 + ls.phase) > 0;
      c.fillStyle = '#334155';
      c.fillRect(ls.x - 10, floorY - 230, 20, 14);
      if (active) {
        c.fillStyle = 'rgba(239, 68, 68, 0.85)';
        c.fillRect(ls.x - 4, floorY - 216, 8, 216);
      } else {
        c.fillStyle = 'rgba(74, 222, 128, 0.35)';
        c.fillRect(ls.x - 2, floorY - 216, 4, 216);
      }
    }

    // Spinning bumper obstacles
    for (const sp of spinners) {
      if (sp.x < camX - 100 || sp.x > camX + vw + 100) continue;
      c.save();
      c.translate(sp.x, sp.y);
      c.fillStyle = '#475569';
      c.fillRect(-6, 0, 12, floorY - sp.y);
      c.rotate(sp.angle);
      c.fillStyle = '#ef4444';
      c.strokeStyle = '#fef08a';
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(-sp.len, -10, sp.len * 2, 20, 10);
      c.fill();
      c.stroke();
      c.restore();
    }

    // Pushable Domino Blocks!
    for (const b of blocks) {
      if (b.x < camX - 120 || b.x > camX + vw + 120) continue;
      c.save();
      c.translate(b.x + b.w / 2, floorY);
      c.rotate(b.angle);
      c.fillStyle = b.color;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-b.w / 2, -b.h, b.w, b.h, 6);
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.fillRect(-b.w / 2 + 4, -b.h + 14, b.w - 8, 8);
      c.fillRect(-b.w / 2 + 4, -b.h + 36, b.w - 8, 8);
      c.restore();
    }

    // Stars
    for (const st of stars) {
      if (st.taken || st.x < camX - 40 || st.x > camX + vw + 40) continue;
      c.font = '26px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('⭐', st.x, st.y + Math.sin(time * 5 + st.x * 0.02) * 5);
    }

    // Finish Trophy!
    c.font = '64px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'bottom';
    c.fillText('🏆', trackLength, floorY - 4 + Math.sin(time * 4) * 6);

    // Avatars
    for (const p of players) {
      drawAvatar(c, p);
    }

    // Particles
    for (const pt of particles) {
      const a = 1 - pt.life / pt.maxLife;
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    c.restore();

    // Per-screen HUD pill
    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.72)';
    c.strokeStyle = vp.color;
    c.lineWidth = 2.5;
    const pct = Math.min(100, Math.round((vp.x / trackLength) * 100));
    const hud = `${vp.label} • ${pct}% • ⭐${vp.score}`;
    c.font = 'bold 15px system-ui, -apple-system, sans-serif';
    const hw = Math.min(vw - 20, Math.max(170, c.measureText(hud).width + 26));
    c.beginPath();
    c.roundRect((vw - hw) / 2, 12, hw, 34, 17);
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

    // Center divider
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
    floorY = Math.max(360, height - 110);
  }

  return { update, render, resize, reset };
}
