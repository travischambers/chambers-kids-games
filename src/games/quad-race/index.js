export const meta = {
  id: 'quad-race',
  name: 'Quad Race',
  icon: '🏁',
  blurb: 'Split-screen 2-player quad bike race with ramps, boosts, and smashable crates!',
  accent: '#f59e0b',
  authors: ['Rocky', 'Archie'],
  category: 'racing',
  order: 18,
};

const MAX_PARTICLES = 110;
const TRACK_LEN = 24000;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function playSound(audio, type) {
  if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    if (type === 'boost') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else if (type === 'smash') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.12);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (type === 'jump') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(660, now + 0.1);
      osc.frequency.setValueAtTime(880, now + 0.2);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    }
    osc.connect(gain);
    gain.connect(audio.compressor);
    osc.start(now);
    osc.stop(now + 0.45);
  } catch {
    // Ignore audio glitches
  }
}

export function mount(ctx) {
  let width = ctx.width || 800;
  let height = ctx.height || 600;
  const audio = ctx.audio;

  const keys = new Set();
  let ramps = [];
  let boosts = [];
  let crates = [];
  let mudPits = [];
  let tires = [];
  let particles = [];
  let winTimer = 0;
  let winnerLabel = '';
  let time = 0;
  let seed = Math.random() * 100;

  function groundY(x) {
    const base = height - 105;
    if (x < 260) return base;
    if (x > TRACK_LEN - 200) return base;
    return (
      base -
      Math.sin((x + seed) * 0.0055) * 38 -
      Math.sin((x + seed * 2) * 0.013) * 18
    );
  }

  function makeRider(id, label, color, helmetColor) {
    return {
      id,
      label,
      color,
      helmetColor,
      x: 120,
      y: height - 150,
      vx: 0,
      vy: 0,
      angle: 0,
      onGround: true,
      boostTimer: 0,
      cameraX: 0,
      smashed: 0,
      wins: 0,
      shake: 0,
      wheelSpin: 0,
    };
  }

  const riders = [
    makeRider(1, 'P1 WASD', '#38bdf8', '#facc15'),
    makeRider(2, 'P2 ARROWS', '#f43f5e', '#4ade80'),
  ];

  function spawnBurst(riderId, x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(70, 260);
      particles.push({
        riderId,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 80,
        size: rand(4, 9),
        color,
        life: 0,
        maxLife: rand(0.35, 0.7),
      });
    }
  }

  function buildTrack() {
    seed = Math.random() * 100;
    ramps = [];
    boosts = [];
    crates = [];
    mudPits = [];
    tires = [];
    particles = [];
    winTimer = 0;
    winnerLabel = '';

    for (let x = 520; x < TRACK_LEN - 380; x += rand(380, 560)) {
      ramps.push({ x, w: 170, h: 92 });
    }
    for (let x = 360; x < TRACK_LEN - 320; x += rand(460, 680)) {
      boosts.push({ x, w: 100 });
    }
    for (let x = 700; x < TRACK_LEN - 400; x += rand(640, 960)) {
      mudPits.push({ x, w: rand(120, 210) });
    }
    for (let x = 860; x < TRACK_LEN - 400; x += rand(700, 1050)) {
      tires.push({ x, r: 22 });
    }
    // Smashable / pushable wooden crates per rider (capped for smooth performance!)
    for (const r of riders) {
      for (let x = 440; x < TRACK_LEN - 260; x += rand(420, 640)) {
        crates.push({
          riderId: r.id,
          x,
          y: groundY(x) - 26,
          vx: 0,
          vy: 0,
          size: 26,
          angle: 0,
          angVel: 0,
          hit: false,
        });
      }
      r.x = 120;
      r.y = groundY(120) - 28;
      r.vx = 0;
      r.vy = 0;
      r.angle = 0;
      r.onGround = true;
      r.boostTimer = 0;
      r.cameraX = 0;
      r.shake = 0;
    }
  }

  function reset() {
    riders[0].wins = 0;
    riders[1].wins = 0;
    riders[0].smashed = 0;
    riders[1].smashed = 0;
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
        const r = riders[0];
        if (r.onGround) {
          r.vy = -440;
          r.onGround = false;
          playSound(audio, 'jump');
        }
      }
      if (k === 'arrowup') {
        audio?.unlock?.();
        const r = riders[1];
        if (r.onGround) {
          r.vy = -440;
          r.onGround = false;
          playSound(audio, 'jump');
        }
      }
      if (k === 'r') buildTrack();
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

    if (winTimer > 0) {
      winTimer -= step;
      if (winTimer <= 0) buildTrack();
      return;
    }

    const halfW = width / 2;

    for (const r of riders) {
      r.shake = Math.max(0, r.shake - step * 30);
      r.boostTimer = Math.max(0, r.boostTimer - step);

      let gas = 0;
      if (r.id === 1) {
        if (keys.has('d')) gas += 1;
        if (keys.has('a')) gas -= 0.7;
      } else {
        if (keys.has('arrowright')) gas += 1;
        if (keys.has('arrowleft')) gas -= 0.7;
      }

      const maxSpd = r.boostTimer > 0 ? 700 : 470;
      r.vx += gas * 680 * step;
      if (r.boostTimer > 0) r.vx = Math.max(r.vx, 620);
      if (gas === 0) r.vx *= Math.pow(0.28, step);
      r.vx = Math.max(-180, Math.min(maxSpd, r.vx));
      r.wheelSpin += r.vx * step * 0.08;

      // Boost pads!
      for (const b of boosts) {
        if (r.onGround && r.x >= b.x && r.x <= b.x + b.w && r.boostTimer <= 0.1) {
          r.boostTimer = 0.85;
          r.vx = Math.max(r.vx + 220, 640);
          r.shake = 5;
          spawnBurst(r.id, r.x - 16, r.y + 12, '#facc15', 10);
          playSound(audio, 'boost');
        }
      }

      // Mud pits slow you down unless you jump!
      for (const m of mudPits) {
        if (r.onGround && r.x >= m.x && r.x <= m.x + m.w) {
          r.vx *= Math.pow(0.28, step);
          if (Math.random() < 0.25) {
            spawnBurst(r.id, r.x - 10, r.y + 20, '#78350f', 2);
          }
        }
      }

      // Bouncy tire bumpers launch you sky-high!
      for (const t of tires) {
        const ty = groundY(t.x) - t.r;
        if (Math.hypot(r.x - t.x, r.y + 8 - ty) < t.r + 22) {
          r.vy = -560;
          r.vx = Math.max(r.vx, 340);
          r.onGround = false;
          r.shake = 6;
          spawnBurst(r.id, t.x, ty, '#38bdf8', 8);
          playSound(audio, 'jump');
        }
      }

      // Ramp height check
      let surfaceY = groundY(r.x);
      let onRamp = false;
      for (const rp of ramps) {
        if (r.x >= rp.x && r.x <= rp.x + rp.w) {
          const t = (r.x - rp.x) / rp.w;
          const rampY = groundY(rp.x) - t * rp.h;
          if (rampY < surfaceY) {
            surfaceY = rampY;
            onRamp = true;
          }
        }
      }

      r.vy += 1180 * step;
      r.x = Math.max(40, r.x + r.vx * step);
      r.y += r.vy * step;

      if (r.y >= surfaceY - 26) {
        if (onRamp && r.vx > 200 && r.x > 40) {
          // MASSIVE launch off big ramps!
          r.vy = Math.min(r.vy, -380 - r.vx * 0.42);
        } else {
          // Check if rider landed upside-down -> CRASH! Race stops & the OTHER player wins!
          const normAng = Math.atan2(Math.sin(r.angle), Math.cos(r.angle));
          if (!r.onGround && Math.abs(normAng) > 1.85) {
            const other = riders[r.id === 1 ? 1 : 0];
            winTimer = 2.6;
            winnerLabel = `💥 ${r.label} CRASHED! ${other.label} WINS!`;
            other.wins += 1;
            r.vx = 0;
            r.vy = 0;
            r.shake = 16;
            spawnBurst(r.id, r.x, r.y, '#ef4444', 24);
            playSound(audio, 'smash');
            return;
          }
          // Check if rider landed a full flip in mid-air!
          if (!r.onGround && Math.abs(r.airSpin || 0) >= Math.PI * 1.65) {
            r.boostTimer = 0.75;
            r.vx = Math.max(r.vx, 580);
            r.smashed += 2;
            r.shake = 7;
            spawnBurst(r.id, r.x, r.y, '#facc15', 14);
            playSound(audio, 'boost');
          }
          r.vy = 0;
          r.airSpin = 0;
        }
        r.y = surfaceY - 26;
        r.onGround = true;
        const slope = (groundY(r.x + 12) - groundY(r.x - 12)) / 24;
        const targetAng = onRamp ? -0.46 : Math.atan(slope);
        r.angle += (targetAng - r.angle) * Math.min(1, step * 14);
      } else {
        r.onGround = false;
        // Full 360° backflips & frontflips in mid-air!
        if (gas !== 0) {
          const spinDelta = -gas * 7.8 * step;
          r.angle += spinDelta;
          r.airSpin = (r.airSpin || 0) + spinDelta;
        } else {
          r.angle += (Math.max(-0.45, Math.min(0.45, r.vy / 900)) - r.angle) * Math.min(1, step * 4);
        }
      }

      // Dirt roost particles while speeding
      if (r.onGround && Math.abs(r.vx) > 220 && Math.random() < 0.35) {
        spawnBurst(r.id, r.x - 20, r.y + 22, r.boostTimer > 0 ? '#facc15' : '#a16207', 1);
      }

      // Finish line (handles ties cleanly!)
      if (winTimer <= 0 && r.x >= TRACK_LEN) {
        const other = riders[r.id === 1 ? 1 : 0];
        winTimer = 2.6;
        if (Math.abs(other.x - r.x) < 48 || other.x >= TRACK_LEN) {
          winnerLabel = '🤝 EPIC TIE! BOTH WIN!';
          riders[0].wins += 1;
          riders[1].wins += 1;
        } else {
          winnerLabel = `${r.label} WINS!`;
          r.wins += 1;
        }
        r.shake = 10;
        spawnBurst(r.id, r.x, r.y - 30, '#facc15', 24);
        spawnBurst(r.id, r.x, r.y - 30, r.color, 24);
        playSound(audio, 'win');
      }

      const targetCam = Math.max(0, r.x - halfW * 0.28);
      r.cameraX += (targetCam - r.cameraX) * Math.min(1, step * 9);
    }

    // Smashable crates!
    for (const c of crates) {
      for (const r of riders) {
        if (c.riderId !== r.id) continue;
        if (
          !c.hit &&
          Math.abs(r.x - c.x) < 34 &&
          Math.abs(r.y - c.y) < 36
        ) {
          c.hit = true;
          c.vx = Math.max(240, r.vx * 1.15) + rand(40, 140);
          c.vy = rand(-340, -180);
          c.angVel = rand(6, 12);
          r.smashed += 1;
          r.shake = Math.min(10, r.shake + 4);
          spawnBurst(r.id, c.x, c.y, '#d97706', 8);
          playSound(audio, 'smash');
        }
      }
      if (c.hit) {
        c.vy += 980 * step;
        c.x += c.vx * step;
        c.y += c.vy * step;
        c.angle += c.angVel * step;
        const gy = groundY(c.x) - 12;
        if (c.y > gy) {
          c.y = gy;
          c.vy *= -0.45;
          c.vx *= 0.8;
        }
      }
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
      pt.vy += 420 * step;
    }
  }

  function drawQuad(c, r) {
    c.save();
    c.translate(r.x, r.y);
    c.rotate(r.angle);

    // Quad chassis
    c.fillStyle = r.color;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-24, -4, 48, 18, 6);
    c.fill();
    c.stroke();

    // Big knobby wheels
    for (const wx of [-16, 16]) {
      c.save();
      c.translate(wx, 15);
      c.rotate(r.wheelSpin);
      c.fillStyle = '#1e293b';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.arc(0, 0, 4, 0, Math.PI * 2);
      c.fill();
      c.fillRect(-1.5, -9, 3, 18);
      c.restore();
    }

    // Rider body + helmet
    c.fillStyle = '#0f172a';
    c.fillRect(-6, -20, 14, 18);
    c.fillStyle = r.helmetColor;
    c.strokeStyle = '#0f172a';
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(2, -26, 10, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Visor
    c.fillStyle = '#38bdf8';
    c.fillRect(4, -30, 8, 5);

    // Turbo flame!
    if (r.boostTimer > 0) {
      c.fillStyle = '#facc15';
      c.beginPath();
      c.moveTo(-24, 0);
      c.lineTo(-46 - rand(0, 16), 5);
      c.lineTo(-24, 11);
      c.closePath();
      c.fill();
    }

    c.restore();
  }

  function renderViewport(c, rider, vx, vw) {
    c.save();
    c.beginPath();
    c.rect(vx, 0, vw, height);
    c.clip();
    c.translate(vx, 0);

    // Sunny sky
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, rider.id === 1 ? '#0284c7' : '#7c3aed');
    sky.addColorStop(0.65, rider.id === 1 ? '#bae6fd' : '#fbcfe8');
    sky.addColorStop(1, '#fef3c7');
    c.fillStyle = sky;
    c.fillRect(0, 0, vw, height);

    if (rider.shake > 0.2) {
      c.translate(rand(-rider.shake, rider.shake), rand(-rider.shake, rider.shake));
    }

    const camX = rider.cameraX;

    // Distant hills
    c.fillStyle = 'rgba(22, 163, 74, 0.28)';
    for (let i = 0; i < 6; i++) {
      const hx = ((i * 320 - camX * 0.2) % (vw + 400) + vw + 400) % (vw + 400) - 120;
      c.beginPath();
      c.arc(hx, height - 70, 140, Math.PI, 0);
      c.fill();
    }

    c.save();
    c.translate(-camX, 0);

    // Rolling dirt track
    c.fillStyle = '#92400e';
    c.beginPath();
    c.moveTo(camX - 40, height);
    for (let x = Math.max(0, camX - 40); x <= camX + vw + 40; x += 24) {
      c.lineTo(x, groundY(x));
    }
    c.lineTo(camX + vw + 40, height);
    c.closePath();
    c.fill();

    // Grass rim
    c.strokeStyle = '#22c55e';
    c.lineWidth = 10;
    c.beginPath();
    for (let x = Math.max(0, camX - 40); x <= camX + vw + 40; x += 24) {
      if (x <= Math.max(0, camX - 40) + 1) c.moveTo(x, groundY(x));
      else c.lineTo(x, groundY(x));
    }
    c.stroke();

    // Ramps
    for (const rp of ramps) {
      if (rp.x + rp.w < camX - 40 || rp.x > camX + vw + 40) continue;
      const base = groundY(rp.x);
      c.fillStyle = '#f59e0b';
      c.strokeStyle = '#451a03';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(rp.x, base);
      c.lineTo(rp.x + rp.w, base - rp.h);
      c.lineTo(rp.x + rp.w, base + 12);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Boost pads
    for (const b of boosts) {
      if (b.x + b.w < camX - 40 || b.x > camX + vw + 40) continue;
      const by = groundY(b.x + b.w / 2);
      c.fillStyle = '#facc15';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2;
      c.fillRect(b.x, by - 7, b.w, 12);
      c.strokeRect(b.x, by - 7, b.w, 12);
      c.fillStyle = '#0f172a';
      c.font = 'bold 12px sans-serif';
      c.textAlign = 'center';
      c.fillText('⚡⚡⚡', b.x + b.w / 2, by + 3);
    }

    // Mud pits
    for (const m of mudPits) {
      if (m.x + m.w < camX - 40 || m.x > camX + vw + 40) continue;
      const my = groundY(m.x + m.w / 2);
      c.fillStyle = '#451a03';
      c.beginPath();
      c.roundRect(m.x, my - 4, m.w, 14, 7);
      c.fill();
      c.fillStyle = '#78350f';
      c.font = 'bold 10px sans-serif';
      c.textAlign = 'center';
      c.fillText('MUD', m.x + m.w / 2, my + 6);
    }

    // Bouncy tire bumpers
    for (const t of tires) {
      if (t.x < camX - 60 || t.x > camX + vw + 60) continue;
      const ty = groundY(t.x) - t.r;
      c.fillStyle = '#0f172a';
      c.strokeStyle = '#38bdf8';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(t.x, ty, t.r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#facc15';
      c.beginPath();
      c.arc(t.x, ty, 6, 0, Math.PI * 2);
      c.fill();
    }

    // Smashable crates
    for (const cr of crates) {
      if (cr.riderId !== rider.id) continue;
      if (cr.x < camX - 60 || cr.x > camX + vw + 60) continue;
      c.save();
      c.translate(cr.x, cr.y);
      c.rotate(cr.angle);
      c.fillStyle = '#d97706';
      c.strokeStyle = '#451a03';
      c.lineWidth = 2.5;
      c.fillRect(-cr.size / 2, -cr.size / 2, cr.size, cr.size);
      c.strokeRect(-cr.size / 2, -cr.size / 2, cr.size, cr.size);
      c.beginPath();
      c.moveTo(-cr.size / 2, -cr.size / 2);
      c.lineTo(cr.size / 2, cr.size / 2);
      c.stroke();
      c.restore();
    }

    // Checkered Finish Line
    const fy = groundY(TRACK_LEN);
    c.fillStyle = '#ffffff';
    c.fillRect(TRACK_LEN - 6, fy - 120, 12, 120);
    for (let r = 0; r < 6; r++) {
      c.fillStyle = r % 2 === 0 ? '#0f172a' : '#ffffff';
      c.fillRect(TRACK_LEN + 6, fy - 120 + r * 12, 44, 12);
    }
    c.font = '34px sans-serif';
    c.textAlign = 'center';
    c.fillText('🏆', TRACK_LEN + 26, fy - 128);

    // Draw Quad Rider
    drawQuad(c, rider);

    // Particles
    for (const pt of particles) {
      if (pt.riderId !== rider.id) continue;
      const a = 1 - pt.life / pt.maxLife;
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    c.restore();

    // Per-screen HUD
    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.72)';
    c.strokeStyle = rider.color;
    c.lineWidth = 2.5;
    const pct = Math.min(100, Math.round((rider.x / TRACK_LEN) * 100));
    const hud = `${rider.label} • ${pct}% • 💥${rider.smashed} • 🏆${rider.wins}`;
    c.font = 'bold 15px system-ui, sans-serif';
    const pw = Math.min(vw - 20, Math.max(180, c.measureText(hud).width + 26));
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
    renderViewport(c, riders[0], 0, halfW);
    renderViewport(c, riders[1], halfW, halfW);

    // Center divider
    c.fillStyle = '#fef08a';
    c.fillRect(halfW - 2, 0, 4, height);

    // Live Race Leader Bar across the top center!
    const p1Pct = Math.max(0, Math.min(1, riders[0].x / TRACK_LEN));
    const p2Pct = Math.max(0, Math.min(1, riders[1].x / TRACK_LEN));
    const leaderText =
      Math.abs(riders[0].x - riders[1].x) < 35
        ? 'TIE!'
        : riders[0].x > riders[1].x
        ? '1ST: P1'
        : '1ST: P2';
    const barW = Math.min(340, width * 0.42);
    const barX = (width - barW) / 2;
    const barY = 56;
    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.78)';
    c.strokeStyle = '#fef08a';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(barX - 12, barY - 12, barW + 24, 34, 17);
    c.fill();
    c.stroke();
    // Track line
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(barX, barY + 5);
    c.lineTo(barX + barW, barY + 5);
    c.stroke();
    // Finish flag dot
    c.font = '14px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('🏆', barX + barW + 2, barY + 5);
    // P1 dot
    c.fillStyle = '#38bdf8';
    c.beginPath();
    c.arc(barX + p1Pct * barW, barY + 5, 7, 0, Math.PI * 2);
    c.fill();
    // P2 dot
    c.fillStyle = '#f43f5e';
    c.beginPath();
    c.arc(barX + p2Pct * barW, barY + 5, 7, 0, Math.PI * 2);
    c.fill();
    // Leader pill text
    c.fillStyle = '#fef08a';
    c.font = '900 12px system-ui, sans-serif';
    c.fillText(leaderText, width / 2, barY - 5);
    c.restore();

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
