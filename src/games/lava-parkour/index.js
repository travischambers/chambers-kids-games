import { createJsonStore } from '../../shared/storage.js';

export const meta = {
  id: 'lava-parkour',
  name: 'Lava Parkour',
  icon: '🌋',
  blurb: 'Dash, bounce, and take risky high-road shortcuts across 3 magma zones in 1P Time Trial or 2P Race!',
  accent: '#fb923c',
  authors: ['Archie', 'Rocky'],
  category: 'courses',
  order: 14,
};

const MAX_PARTICLES = 150;
const FIRST_TO_WINS = 3;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER = 0.13;
const DASH_DURATION = 0.15;
const DASH_SPEED = 660;
const CRUMBLE_DELAY = 0.58;
const CRUMBLE_RESPAWN = 2.6;

const ZONE_NAMES = [
  'ZONE 1: MAGMA STONES',
  'ZONE 2: CRUMBLE & GEYSERS',
  'ZONE 3: CROWN SPRINT',
];

const recordStore = createJsonStore('lava-parkour-records-v1', {
  defaultValue: () => ({ courses: {} }),
  sanitize: (raw) => {
    if (!raw || typeof raw !== 'object' || typeof raw.courses !== 'object' || raw.courses === null) {
      return { courses: {} };
    }
    const clean = {};
    for (const [k, v] of Object.entries(raw.courses)) {
      if (!v || typeof v !== 'object') continue;
      const bestTime = Number(v.bestTime);
      const bestStars = Number(v.bestStars);
      if (Number.isFinite(bestTime) && bestTime > 0) {
        clean[k] = {
          bestTime: Math.round(bestTime * 100) / 100,
          bestStars: Math.max(0, Math.min(3, Number.isFinite(bestStars) ? Math.floor(bestStars) : 0)),
        };
      }
    }
    return { courses: clean };
  },
});

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function formatTime(sec) {
  return `${sec.toFixed(2)}s`;
}

function playSound(audio, type) {
  if (type === 'jump') {
    audio?.playTone?.({ type: 'sine', freq: 270, endFreq: 560, duration: 0.13, volume: 0.13 });
  } else if (type === 'doubleJump') {
    audio?.playTone?.({ type: 'triangle', freq: 380, endFreq: 740, duration: 0.14, volume: 0.14 });
  } else if (type === 'dash') {
    audio?.playTone?.({ type: 'sawtooth', freq: 520, endFreq: 190, duration: 0.13, volume: 0.12, attack: 0.005 });
  } else if (type === 'bounce') {
    audio?.playTone?.({ type: 'triangle', freq: 220, endFreq: 820, duration: 0.22, volume: 0.17, attack: 0.01 });
  } else if (type === 'gem') {
    audio?.playSequence?.([587, 880, 1175], { type: 'triangle', step: 0.055, duration: 0.14, volume: 0.14, attack: 0.01 });
  } else if (type === 'checkpoint') {
    audio?.playSequence?.([523, 659], { type: 'sine', step: 0.06, duration: 0.12, volume: 0.12, attack: 0.01 });
  } else if (type === 'crumble') {
    audio?.playTone?.({ type: 'square', freq: 160, endFreq: 90, duration: 0.12, volume: 0.09 });
  } else if (type === 'hurt') {
    audio?.playTone?.({ type: 'sawtooth', freq: 220, endFreq: 85, duration: 0.2, volume: 0.14 });
  } else if (type === 'win') {
    audio?.playSequence?.([440, 554, 659, 880], { type: 'triangle', step: 0.085, duration: 0.2, volume: 0.17, attack: 0.02 });
  }
}

export function mount(ctx) {
  let width = ctx.width || 800;
  let height = ctx.height || 600;
  const audio = ctx.audio;

  let mode = '2p'; // '2p' | '1p'
  let course = 1;
  let platforms = [];
  let geysers = [];
  let gems = [];
  let zoneBounds = [0, 0, 0];
  let particles = [];
  const keys = new Set();
  let time = 0;
  let raceTime = 0;
  let raceStarted = false;
  let parTime = 24;
  let goal = { x: 2000, y: 300 };
  let records = recordStore.load();

  // Round / Match finish state
  let roundOver = false;
  let matchOver = false;
  let winnerId = null;
  let finishSummary = null;

  // Clickable UI hitboxes updated each frame
  let modeBtnRect = { x: 0, y: 0, w: 0, h: 0 };
  let primaryBtnRect = null;
  let secondaryBtnRect = null;

  function makePlayer(id, label, color, bandColor) {
    return {
      id,
      label,
      x: 90,
      y: 260,
      vx: 0,
      vy: 0,
      w: 32,
      h: 38,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsLeft: 2,
      dashReady: true,
      dashTimer: 0,
      dashDir: 1,
      dir: 1,
      color,
      bandColor,
      cameraX: 0,
      checkpoint: { x: 90, y: 260 },
      activatedCheckpoints: new Set(),
      takenGems: new Set(),
      crumbleState: new Map(), // platformId -> { state: 'shaking'|'gone', timer: number }
      trails: [],
      flow: 0,
      lastPlatformId: 0,
      falls: 0,
      crowns: 0,
      zoneBanner: '',
      zoneBannerTimer: 0,
      lastZone: 0,
      shake: 0,
      hitStop: 0,
    };
  }

  const players = [
    makePlayer(1, 'P1', '#38bdf8', '#facc15'),
    makePlayer(2, 'P2', '#f472b6', '#4ade80'),
  ];

  function activePlayers() {
    return mode === '1p' ? [players[0]] : players;
  }

  function spawnBurst(playerId, x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = rand(0, Math.PI * 2);
      const spd = rand(70, 290);
      particles.push({
        playerId,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 55,
        size: rand(3.5, 9),
        color,
        life: 0,
        maxLife: rand(0.3, 0.65),
      });
    }
  }

  function buildCourse() {
    platforms = [];
    geysers = [];
    gems = [];
    particles = [];
    roundOver = false;
    matchOver = false;
    winnerId = null;
    finishSummary = null;
    raceTime = 0;
    raceStarted = false;

    const rng = createRng(course * 7919 + 1337);
    const rRange = (a, b) => a + rng() * (b - a);
    const baseY = Math.max(320, height - 155);
    const diff = Math.min(3, course - 1); // 0..3 scaling

    let nextId = 1;
    const addPlatform = (opts) => {
      const p = {
        id: nextId++,
        x: opts.x,
        y: opts.y,
        baseY: opts.y,
        w: opts.w,
        h: opts.h || 26,
        color: opts.color || '#a855f7',
        type: opts.type || 'solid',
        zone: opts.zone ?? 0,
        highRoad: Boolean(opts.highRoad),
        phase: opts.phase ?? rRange(0, Math.PI * 2),
        amp: opts.amp ?? 0,
        speed: opts.speed ?? rRange(1.5, 2.2),
        checkpoint: opts.type === 'checkpoint' || Boolean(opts.checkpoint),
      };
      platforms.push(p);
      return p;
    };

    // Start Island
    addPlatform({
      x: 20,
      y: baseY,
      w: 200,
      h: 32,
      color: '#22c55e',
      type: 'solid',
      checkpoint: true,
      zone: 0,
    });

    let curX = 220;
    let curY = baseY;
    zoneBounds[0] = 0;

    // --- ZONE 1: MAGMA STONES (8 platforms + 1 High-Road Gem Shortcut) ---
    const z1Count = 8 + Math.min(2, diff);
    for (let i = 0; i < z1Count; i++) {
      const gap = rRange(72, 118 + diff * 6);
      const pw = rRange(105, 155 - diff * 6);
      curX += gap;
      curY = Math.max(210, Math.min(baseY + 20, curY + rRange(-50, 45)));

      let type = 'solid';
      let color = '#a855f7';
      if (i === 3 || i === z1Count - 2) {
        type = 'bouncy';
        color = '#facc15';
      }

      addPlatform({ x: curX, y: curY, w: pw, type, color, zone: 0 });

      // High-road shortcut after first bounce pad (i === 3)
      if (i === 3) {
        const hiX = curX + pw + 55;
        const hiY = Math.max(135, curY - 125);
        addPlatform({ x: hiX, y: hiY, w: 92, h: 20, color: '#fbbf24', type: 'solid', zone: 0, highRoad: true });
        addPlatform({ x: hiX + 165, y: hiY - 12, w: 86, h: 20, color: '#fbbf24', type: 'solid', zone: 0, highRoad: true });
        gems.push({ id: 0, x: hiX + 208, y: hiY - 56, r: 15, zone: 0 });
      }

      curX += pw;
    }

    // Checkpoint 1 (Start of Zone 2)
    curX += 80;
    curY = Math.max(220, Math.min(baseY, curY));
    addPlatform({ x: curX, y: curY, w: 150, color: '#22c55e', type: 'checkpoint', zone: 1 });
    zoneBounds[1] = curX;
    curX += 150;

    // --- ZONE 2: CRUMBLE & GEYSERS (10 platforms + telegraphed geysers + High-Road Gem #2) ---
    const z2Count = 10 + Math.min(3, diff);
    for (let i = 0; i < z2Count; i++) {
      const gap = rRange(82, 134 + diff * 8);
      const pw = rRange(92, 140 - diff * 6);

      // Add telegraphed lava geysers in select gaps
      if (i === 2 || i === 5 || i === 8) {
        geysers.push({
          x: curX + gap * 0.5,
          w: 38,
          phase: rRange(0, 3.6),
          calmDur: Math.max(1.4, 2.0 - diff * 0.15),
          warnDur: 1.05,
          eruptDur: 0.85,
          maxHeight: Math.min(height * 0.62, 340),
        });
      }

      curX += gap;
      curY = Math.max(195, Math.min(baseY + 18, curY + rRange(-55, 50)));

      let type = 'solid';
      let color = '#9333ea';
      if (i % 3 === 1 || i % 3 === 2) {
        type = 'crumble';
        color = '#7c2d12';
      } else if (i === 4) {
        type = 'bouncy';
        color = '#facc15';
      }

      addPlatform({ x: curX, y: curY, w: pw, type, color, zone: 1 });

      // High-road shortcut #2 over the mid-zone geyser
      if (i === 4) {
        const hiX = curX + pw + 60;
        const hiY = Math.max(130, curY - 135);
        addPlatform({ x: hiX, y: hiY, w: 86, h: 20, color: '#fbbf24', type: 'crumble', zone: 1, highRoad: true });
        gems.push({ id: 1, x: hiX + 43, y: hiY - 46, r: 15, zone: 1 });
        addPlatform({ x: hiX + 160, y: hiY + 10, w: 84, h: 20, color: '#fbbf24', type: 'solid', zone: 1, highRoad: true });
      }

      curX += pw;
    }

    // Checkpoint 2 (Start of Zone 3)
    curX += 85;
    curY = Math.max(220, Math.min(baseY, curY));
    addPlatform({ x: curX, y: curY, w: 150, color: '#22c55e', type: 'checkpoint', zone: 2 });
    zoneBounds[2] = curX;
    curX += 150;

    // --- ZONE 3: CROWN SPRINT (9 platforms: moving, crumble, bounce, dash gaps + Gem #3) ---
    const z3Count = 9 + Math.min(3, diff);
    for (let i = 0; i < z3Count; i++) {
      const gap = rRange(92, 148 + diff * 10);
      const pw = rRange(84, 128 - diff * 5);

      if (i === 3 || i === 6) {
        geysers.push({
          x: curX + gap * 0.5,
          w: 40,
          phase: rRange(0, 3.6),
          calmDur: Math.max(1.3, 1.8 - diff * 0.15),
          warnDur: 1.0,
          eruptDur: 0.85,
          maxHeight: Math.min(height * 0.65, 360),
        });
      }

      curX += gap;
      curY = Math.max(185, Math.min(baseY + 15, curY + rRange(-60, 55)));

      let type = 'moving';
      let color = '#38bdf8';
      let amp = rRange(34, 62);
      if (i === 2 || i === 5) {
        type = 'bouncy';
        color = '#facc15';
        amp = 0;
      } else if (i % 3 === 1) {
        type = 'crumble';
        color = '#7c2d12';
        amp = 0;
      }

      addPlatform({
        x: curX,
        y: curY,
        w: pw,
        type,
        color,
        amp,
        speed: rRange(1.7, 2.5 + diff * 0.2),
        zone: 2,
      });

      // High-road shortcut #3 near the finale
      if (i === 5) {
        const hiX = curX + pw + 70;
        const hiY = Math.max(125, curY - 135);
        addPlatform({ x: hiX, y: hiY, w: 80, h: 20, color: '#fbbf24', type: 'solid', zone: 2, highRoad: true });
        gems.push({ id: 2, x: hiX + 40, y: hiY - 46, r: 15, zone: 2 });
      }

      curX += pw;
    }

    // Finish Crown Island
    const finishX = curX + 100;
    const finishY = Math.max(210, Math.min(baseY, curY));
    addPlatform({
      x: finishX,
      y: finishY,
      w: 240,
      h: 34,
      color: '#f472b6',
      type: 'goal',
      zone: 2,
    });
    goal = { x: finishX + 130, y: finishY };

    // Calculate fair Par Time from total course distance (~260 px/s average for a skilled run)
    parTime = Math.round((goal.x / 265) * 2) / 2;

    const startPt = { x: 95, y: baseY - 50 };
    for (const p of players) {
      p.checkpoint = { ...startPt };
      p.x = startPt.x;
      p.y = startPt.y;
      p.vx = 0;
      p.vy = 0;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.jumpsLeft = 2;
      p.dashReady = true;
      p.dashTimer = 0;
      p.dir = 1;
      p.cameraX = 0;
      p.activatedCheckpoints = new Set([1]);
      p.takenGems = new Set();
      p.crumbleState = new Map();
      p.trails = [];
      p.flow = 0;
      p.lastPlatformId = 1;
      p.falls = 0;
      p.lastZone = 0;
      p.zoneBanner = ZONE_NAMES[0];
      p.zoneBannerTimer = 2.0;
      p.shake = 0;
      p.hitStop = 0;
    }
  }

  function resetMatch() {
    course = 1;
    players[0].crowns = 0;
    players[1].crowns = 0;
    buildCourse();
  }

  function reset() {
    resetMatch();
  }

  function toggleMode() {
    mode = mode === '2p' ? '1p' : '2p';
    resetMatch();
  }

  function advanceRound() {
    if (matchOver) {
      resetMatch();
      return;
    }
    course += 1;
    buildCourse();
  }

  function retryCourse() {
    if (matchOver) {
      resetMatch();
      return;
    }
    buildCourse();
  }

  function queueJump(player) {
    audio?.unlock?.();
    if (roundOver) return;
    raceStarted = true;
    player.jumpBufferTimer = JUMP_BUFFER;
  }

  function executeJump(player) {
    const canGroundJump = player.onGround || player.coyoteTimer > 0;
    if (canGroundJump) {
      player.vy = -575;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.jumpsLeft = 1;
      spawnBurst(player.id, player.x + player.w / 2, player.y + player.h, '#e0f2fe', 7);
      playSound(audio, 'jump');
      return true;
    }
    if (player.jumpsLeft > 0) {
      player.vy = -515;
      player.jumpsLeft -= 1;
      player.jumpBufferTimer = 0;
      spawnBurst(player.id, player.x + player.w / 2, player.y + player.h, '#bae6fd', 9);
      playSound(audio, 'doubleJump');
      return true;
    }
    return false;
  }

  function releaseJump(player) {
    if (player.vy < -220 && player.dashTimer <= 0) {
      player.vy *= 0.55;
    }
  }

  function triggerDash(player) {
    audio?.unlock?.();
    if (roundOver || !player.dashReady || player.dashTimer > 0) return;
    raceStarted = true;
    player.dashReady = false;
    player.dashTimer = DASH_DURATION;
    player.dashDir = player.dir || 1;
    player.vy = 0;
    player.vx = player.dashDir * DASH_SPEED;
    player.shake = 4.5;
    player.hitStop = 0.025;
    spawnBurst(player.id, player.x + player.w / 2, player.y + player.h / 2, '#fb923c', 12);
    playSound(audio, 'dash');
  }

  function sendToCheckpoint(player, lavaY) {
    spawnBurst(player.id, player.x + player.w / 2, Math.min(lavaY, player.y + player.h), '#fb923c', 18);
    playSound(audio, 'hurt');
    player.shake = 10;
    player.hitStop = 0.04;
    player.falls += 1;
    player.flow = 0;
    player.x = player.checkpoint.x;
    player.y = player.checkpoint.y;
    player.vx = 0;
    player.vy = -170;
    player.jumpsLeft = 2;
    player.dashReady = true;
    player.dashTimer = 0;
    player.crumbleState.clear();
  }

  function getGeyserState(g) {
    const cycle = g.calmDur + g.warnDur + g.eruptDur;
    const t = (time + g.phase) % cycle;
    if (t < g.calmDur) {
      return { phase: 'calm', progress: t / g.calmDur };
    }
    if (t < g.calmDur + g.warnDur) {
      return { phase: 'warn', progress: (t - g.calmDur) / g.warnDur };
    }
    return { phase: 'erupt', progress: (t - g.calmDur - g.warnDur) / g.eruptDur };
  }

  function completeRound(winner) {
    roundOver = true;
    winnerId = winner.id;
    winner.shake = 10;
    spawnBurst(winner.id, goal.x, goal.y - 45, '#facc15', 26);
    spawnBurst(winner.id, goal.x, goal.y - 45, winner.color, 26);
    playSound(audio, 'win');

    if (mode === '1p') {
      const beatPar = raceTime <= parTime;
      const allGems = winner.takenGems.size >= gems.length;
      const zeroFalls = winner.falls === 0;
      const stars = (beatPar ? 1 : 0) + (allGems ? 1 : 0) + (zeroFalls ? 1 : 0);
      const key = `c${course}`;
      const prev = records.courses[key];
      const isNewBest = !prev || raceTime < prev.bestTime;
      const bestTime = prev ? Math.min(prev.bestTime, raceTime) : raceTime;
      const bestStars = prev ? Math.max(prev.bestStars, stars) : stars;
      records.courses[key] = {
        bestTime: Math.round(bestTime * 100) / 100,
        bestStars,
      };
      recordStore.save(records);

      finishSummary = {
        title: `COURSE ${course} CLEAR!`,
        time: raceTime,
        parTime,
        beatPar,
        allGems,
        zeroFalls,
        stars,
        isNewBest,
        bestTime,
        gems: winner.takenGems.size,
        totalGems: gems.length,
        falls: winner.falls,
      };
    } else {
      winner.crowns += 1;
      matchOver = winner.crowns >= FIRST_TO_WINS;
      finishSummary = {
        title: matchOver
          ? `${winner.label} WINS THE MATCH! 👑`
          : `${winner.label} TAKES COURSE ${course}!`,
        time: raceTime,
        gems: winner.takenGems.size,
        totalGems: gems.length,
        falls: winner.falls,
        p1Crowns: players[0].crowns,
        p2Crowns: players[1].crowns,
      };
    }
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    const wasDown = keys.has(k);
    keys.add(k);
    if (wasDown) return;

    if (k === '1' && mode !== '1p') {
      mode = '1p';
      resetMatch();
      return;
    }
    if (k === '2' && mode !== '2p') {
      mode = '2p';
      resetMatch();
      return;
    }
    if (k === 'r') {
      retryCourse();
      return;
    }
    if (roundOver && (k === 'enter' || k === ' ')) {
      advanceRound();
      return;
    }

    // P1 controls
    if (k === 'w' || k === ' ') queueJump(players[0]);
    if (k === 's' || k === 'shift') triggerDash(players[0]);

    // P2 controls (or arrow controls for P1 in 1P mode!)
    if (mode === '1p') {
      if (k === 'arrowup') queueJump(players[0]);
      if (k === 'arrowdown') triggerDash(players[0]);
    } else {
      if (k === 'arrowup') queueJump(players[1]);
      if (k === 'arrowdown') triggerDash(players[1]);
    }
  }

  function onKeyUp(e) {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === 'w' || k === ' ') releaseJump(players[0]);
    if (mode === '1p' && k === 'arrowup') releaseJump(players[0]);
    if (mode === '2p' && k === 'arrowup') releaseJump(players[1]);
  }

  function hitRect(rect, x, y) {
    return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function onPointerDown(e) {
    audio?.unlock?.();
    const rect = ctx.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (hitRect(modeBtnRect, x, y)) {
      toggleMode();
      return;
    }
    if (roundOver) {
      if (hitRect(primaryBtnRect, x, y)) {
        advanceRound();
        return;
      }
      if (hitRect(secondaryBtnRect, x, y)) {
        retryCourse();
        return;
      }
      return;
    }

    if (mode === '1p') {
      queueJump(players[0]);
    } else if (x < width / 2) {
      queueJump(players[0]);
    } else {
      queueJump(players[1]);
    }
  }

  window.addEventListener('keydown', onKeyDown, { signal: ctx.signal });
  window.addEventListener('keyup', onKeyUp, { signal: ctx.signal });
  ctx.canvas.addEventListener('pointerdown', onPointerDown, { signal: ctx.signal });

  buildCourse();

  let musicBeatTimer = 0.25;
  let musicStep = 0;

  function playMusicTick() {
    let intensity = 0.25;
    if (mode === '2p') {
      const p1Pct = players[0].x / Math.max(1, goal.x);
      const p2Pct = players[1].x / Math.max(1, goal.x);
      intensity = Math.min(1, 0.2 + Math.abs(p1Pct - p2Pct) * 1.4);
    } else {
      intensity = Math.min(1, 0.25 + (players[0].x / Math.max(1, goal.x)) * 0.65);
    }

    const notes = [220, 261.63, 329.63, 293.66, 392.0, 329.63];
    const baseFreq = notes[musicStep % notes.length];
    const freq = baseFreq * (1 + intensity * 0.2);
    const vol = 0.022 + intensity * 0.055;

    if (!audio?.playTone?.({ type: 'sine', freq, duration: 0.24, volume: vol, attack: 0.02 })) {
      return;
    }
    musicStep += 1;
    musicBeatTimer = Math.max(0.18, 0.46 - intensity * 0.22);
  }

  function update(dt) {
    const step = Math.min(dt, 0.04);
    time += step;

    musicBeatTimer -= step;
    if (musicBeatTimer <= 0 && !roundOver) {
      playMusicTick();
    }

    if (raceStarted && !roundOver) {
      raceTime += step;
    }

    // Update shared moving platforms
    for (const p of platforms) {
      if (p.type === 'moving') {
        p.y = p.baseY + Math.sin(time * p.speed + p.phase) * p.amp;
      }
    }

    const list = activePlayers();
    const viewW = mode === '1p' ? width : width / 2;
    const lavaY = height - 42;

    for (const player of list) {
      player.shake = Math.max(0, player.shake - step * 35);
      player.zoneBannerTimer = Math.max(0, player.zoneBannerTimer - step);

      // Update per-player crumbling platforms
      for (const [pid, cs] of player.crumbleState.entries()) {
        cs.timer -= step;
        if (cs.state === 'shaking' && cs.timer <= 0) {
          cs.state = 'gone';
          cs.timer = CRUMBLE_RESPAWN;
          const plat = platforms.find((pl) => pl.id === pid);
          if (plat) {
            spawnBurst(player.id, plat.x + plat.w / 2, plat.y + plat.h / 2, '#ea580c', 12);
          }
          playSound(audio, 'crumble');
        } else if (cs.state === 'gone' && cs.timer <= 0) {
          player.crumbleState.delete(pid);
        }
      }

      // Fade dash/flow afterimages
      for (let i = player.trails.length - 1; i >= 0; i--) {
        player.trails[i].life -= step;
        if (player.trails[i].life <= 0) player.trails.splice(i, 1);
      }

      if (roundOver) continue;

      if (player.hitStop > 0) {
        player.hitStop = Math.max(0, player.hitStop - step);
        continue;
      }

      let mx = 0;
      if (player.id === 1) {
        if (keys.has('a') || (mode === '1p' && keys.has('arrowleft'))) mx -= 1;
        if (keys.has('d') || (mode === '1p' && keys.has('arrowright'))) mx += 1;
      } else {
        if (keys.has('arrowleft')) mx -= 1;
        if (keys.has('arrowright')) mx += 1;
      }

      if (mx !== 0) {
        raceStarted = true;
        player.dir = mx > 0 ? 1 : -1;
      }

      // Timers for coyote time & jump buffer
      if (player.onGround) {
        player.coyoteTimer = COYOTE_TIME;
      } else {
        player.coyoteTimer = Math.max(0, player.coyoteTimer - step);
      }
      if (player.jumpBufferTimer > 0) {
        player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - step);
        executeJump(player);
      }

      // Movement & Dash
      if (player.dashTimer > 0) {
        player.dashTimer = Math.max(0, player.dashTimer - step);
        player.vx = player.dashDir * DASH_SPEED;
        player.vy = 0;
        player.trails.push({ x: player.x, y: player.y, life: 0.22, color: '#fb923c' });
      } else {
        const flowBonus = 1 + Math.min(3, player.flow) * 0.06;
        const maxSpeed = 330 * flowBonus;
        const accel = player.onGround ? 16 : 11;
        player.vx += (mx * maxSpeed - player.vx) * Math.min(1, step * accel);
        player.vy = Math.min(920, player.vy + 1380 * step);
        if (player.flow >= 2 && Math.abs(player.vx) > 220 && Math.random() < 0.45) {
          player.trails.push({ x: player.x, y: player.y, life: 0.16, color: '#facc15' });
        }
      }

      const prevBottom = player.y + player.h;
      player.x = Math.max(0, player.x + player.vx * step);
      player.y += player.vy * step;
      player.onGround = false;

      // Platform landing
      for (const p of platforms) {
        const cs = player.crumbleState.get(p.id);
        if (cs && cs.state === 'gone') continue;

        if (
          player.vy >= 0 &&
          player.x + player.w > p.x + 4 &&
          player.x < p.x + p.w - 4 &&
          prevBottom <= p.y + 16 &&
          player.y + player.h >= p.y
        ) {
          player.y = p.y - player.h;
          player.onGround = true;
          player.jumpsLeft = 2;
          player.dashReady = true;

          // Build Flow Streak when advancing to new forward platforms
          if (p.id > player.lastPlatformId) {
            player.flow = Math.min(3, player.flow + 1);
            player.lastPlatformId = p.id;
          }

          if (p.type === 'crumble' && !cs) {
            player.crumbleState.set(p.id, { state: 'shaking', timer: CRUMBLE_DELAY });
          }

          if (p.type === 'bouncy') {
            player.vy = -830;
            player.onGround = false;
            player.jumpsLeft = 2;
            player.dashReady = true;
            player.shake = 5.5;
            spawnBurst(player.id, player.x + player.w / 2, p.y, '#facc15', 12);
            playSound(audio, 'bounce');
          } else {
            player.vy = 0;
            if (player.jumpBufferTimer > 0) {
              executeJump(player);
            }
          }

          if (p.checkpoint && !player.activatedCheckpoints.has(p.id)) {
            player.activatedCheckpoints.add(p.id);
            player.checkpoint = { x: p.x + p.w / 2 - player.w / 2, y: p.y - player.h - 10 };
            spawnBurst(player.id, p.x + p.w / 2, p.y - 20, '#4ade80', 14);
            playSound(audio, 'checkpoint');
          }
        }
      }

      // Zone transition announcement
      const curZone = player.x >= zoneBounds[2] ? 2 : player.x >= zoneBounds[1] ? 1 : 0;
      if (curZone > player.lastZone) {
        player.lastZone = curZone;
        player.zoneBanner = ZONE_NAMES[curZone];
        player.zoneBannerTimer = 2.1;
      }

      // Crown Gem pickups (high-road shortcuts)
      for (const gem of gems) {
        if (player.takenGems.has(gem.id)) continue;
        if (Math.hypot(player.x + player.w / 2 - gem.x, player.y + player.h / 2 - gem.y) < 34) {
          player.takenGems.add(gem.id);
          player.flow = Math.min(3, player.flow + 1);
          player.dashReady = true;
          spawnBurst(player.id, gem.x, gem.y, '#38bdf8', 16);
          spawnBurst(player.id, gem.x, gem.y, '#facc15', 10);
          playSound(audio, 'gem');
        }
      }

      // Telegraphed Lava Geyser hazard collision
      for (const g of geysers) {
        const gs = getGeyserState(g);
        if (gs.phase !== 'erupt') continue;
        const hRatio = Math.sin(gs.progress * Math.PI);
        const colH = g.maxHeight * Math.max(0.15, hRatio);
        const topY = lavaY - colH;
        if (
          player.x + player.w > g.x - g.w * 0.42 &&
          player.x < g.x + g.w * 0.42 &&
          player.y + player.h > topY + 8 &&
          player.y < lavaY
        ) {
          sendToCheckpoint(player, lavaY);
          break;
        }
      }

      // Goal Crown finish
      if (
        !roundOver &&
        Math.hypot(player.x + player.w / 2 - goal.x, player.y + player.h - goal.y) < 62
      ) {
        completeRound(player);
      }

      // Lava splash
      if (player.y + player.h > lavaY + 8) {
        sendToCheckpoint(player, lavaY);
      }

      // Smooth camera follow
      const targetCam = Math.max(0, player.x - viewW * 0.34);
      player.cameraX += (targetCam - player.cameraX) * Math.min(1, step * 8.5);
    }

    // Particles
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
    if (ghost) c.globalAlpha = 0.38;
    c.translate(p.x + p.w / 2, p.y + p.h / 2);
    c.scale(p.dir, 1);

    // Subtle flow flame aura at flow >= 2
    if (!ghost && p.flow >= 2) {
      c.fillStyle = p.flow >= 3 ? 'rgba(251, 146, 60, 0.38)' : 'rgba(250, 204, 21, 0.28)';
      c.beginPath();
      c.arc(0, 0, p.w * 0.82 + Math.sin(time * 16) * 2, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = p.dashTimer > 0 ? '#fed7aa' : p.color;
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

  function drawGem(c, x, y, r) {
    c.save();
    c.translate(x, y);
    c.fillStyle = '#38bdf8';
    c.strokeStyle = '#fef08a';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(r * 0.82, 0);
    c.lineTo(0, r);
    c.lineTo(-r * 0.82, 0);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.beginPath();
    c.moveTo(0, -r * 0.65);
    c.lineTo(r * 0.35, -r * 0.05);
    c.lineTo(0, r * 0.25);
    c.lineTo(-r * 0.35, -r * 0.05);
    c.closePath();
    c.fill();
    c.restore();
  }

  function renderViewport(c, viewPlayer, vx, vw) {
    c.save();
    c.beginPath();
    c.rect(vx, 0, vw, height);
    c.clip();
    c.translate(vx, 0);

    // Sky gradient shifts subtly by zone
    const sky = c.createLinearGradient(0, 0, 0, height);
    if (viewPlayer.lastZone === 2) {
      sky.addColorStop(0, '#450a0a');
      sky.addColorStop(0.55, '#7c2d12');
      sky.addColorStop(1, '#9a3412');
    } else if (viewPlayer.lastZone === 1) {
      sky.addColorStop(0, '#2e1065');
      sky.addColorStop(0.55, '#581c87');
      sky.addColorStop(1, '#9a3412');
    } else {
      sky.addColorStop(0, viewPlayer.id === 1 ? '#1e1b4b' : '#3b0764');
      sky.addColorStop(0.55, viewPlayer.id === 1 ? '#312e81' : '#581c87');
      sky.addColorStop(1, '#7c2d12');
    }
    c.fillStyle = sky;
    c.fillRect(0, 0, vw, height);

    if (viewPlayer.shake > 0.2) {
      c.translate(rand(-viewPlayer.shake, viewPlayer.shake), rand(-viewPlayer.shake, viewPlayer.shake));
    }

    const camX = viewPlayer.cameraX;
    const lavaY = height - 42;

    // Stars / Embers
    c.fillStyle = 'rgba(255,255,255,0.42)';
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 173 - camX * 0.15) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const sy = (i * 89) % (height * 0.58);
      c.beginPath();
      c.arc(sx, sy, (i % 3) + 1.1, 0, Math.PI * 2);
      c.fill();
    }

    c.save();
    c.translate(-camX, 0);

    // Telegraphed Lava Geysers (behind platforms)
    for (const g of geysers) {
      if (g.x < camX - 80 || g.x > camX + vw + 80) continue;
      const gs = getGeyserState(g);
      if (gs.phase === 'warn') {
        const pulse = 0.5 + 0.5 * Math.sin(time * 24);
        c.fillStyle = `rgba(251, 146, 60, ${0.22 + pulse * 0.35})`;
        c.fillRect(g.x - g.w * 0.5, lavaY - 46, g.w, 46);
        c.fillStyle = '#fef08a';
        c.font = 'bold 16px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('▲ ! ▲', g.x, lavaY - 52 - pulse * 6);
      } else if (gs.phase === 'erupt') {
        const hRatio = Math.sin(gs.progress * Math.PI);
        const colH = g.maxHeight * Math.max(0.15, hRatio);
        const grad = c.createLinearGradient(0, lavaY - colH, 0, lavaY);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.35, '#fb923c');
        grad.addColorStop(1, '#ea580c');
        c.fillStyle = grad;
        c.beginPath();
        c.roundRect(g.x - g.w * 0.45, lavaY - colH, g.w * 0.9, colH + 12, 16);
        c.fill();
      }
    }

    // Platforms
    for (const p of platforms) {
      if (p.x + p.w < camX - 60 || p.x > camX + vw + 60) continue;
      const cs = viewPlayer.crumbleState.get(p.id);
      if (cs && cs.state === 'gone') {
        // Faint ghost outline showing it will respawn
        c.save();
        c.strokeStyle = 'rgba(251, 146, 60, 0.32)';
        c.setLineDash([6, 6]);
        c.lineWidth = 2;
        c.strokeRect(p.x, p.y, p.w, p.h);
        c.restore();
        continue;
      }

      const ox = cs && cs.state === 'shaking' ? rand(-3.5, 3.5) : 0;
      const oy = cs && cs.state === 'shaking' ? rand(-2, 2) : 0;

      c.fillStyle = cs && cs.state === 'shaking' ? '#ea580c' : p.color;
      c.strokeStyle = p.highRoad ? '#fef08a' : '#0f172a';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(p.x + ox, p.y + oy, p.w, p.h, 10);
      c.fill();
      c.stroke();

      c.fillStyle = 'rgba(255,255,255,0.32)';
      c.beginPath();
      c.roundRect(p.x + ox + 6, p.y + oy + 4, p.w - 12, 5, 3);
      c.fill();

      if (p.type === 'crumble') {
        // Draw visible fracture lines so player reads crumbling rock immediately
        c.strokeStyle = '#fb923c';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(p.x + ox + p.w * 0.3, p.y + oy + 3);
        c.lineTo(p.x + ox + p.w * 0.38, p.y + oy + p.h * 0.55);
        c.lineTo(p.x + ox + p.w * 0.33, p.y + oy + p.h - 3);
        c.moveTo(p.x + ox + p.w * 0.68, p.y + oy + 3);
        c.lineTo(p.x + ox + p.w * 0.62, p.y + oy + p.h * 0.6);
        c.lineTo(p.x + ox + p.w * 0.72, p.y + oy + p.h - 3);
        c.stroke();
      } else if (p.type === 'bouncy') {
        c.fillStyle = '#0f172a';
        c.font = 'bold 12px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('▲ BOUNCE ▲', p.x + p.w / 2, p.y + 17);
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

    // High-Road Crown Gems
    for (const gem of gems) {
      if (viewPlayer.takenGems.has(gem.id)) continue;
      if (gem.x < camX - 40 || gem.x > camX + vw + 40) continue;
      const bob = Math.sin(time * 6 + gem.id * 1.7) * 5;
      drawGem(c, gem.x, gem.y + bob, gem.r);
    }

    // Dash / Flow trails
    for (const tr of viewPlayer.trails) {
      c.save();
      c.globalAlpha = Math.max(0, tr.life * 2.2);
      c.fillStyle = tr.color;
      c.beginPath();
      c.roundRect(tr.x, tr.y, viewPlayer.w, viewPlayer.h, 10);
      c.fill();
      c.restore();
    }

    // Rival ghost in 2P mode
    if (mode === '2p') {
      const other = players[viewPlayer.id === 1 ? 1 : 0];
      if (other.x > camX - 60 && other.x < camX + vw + 60) {
        drawHero(c, other, true);
      }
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

    // Bubbling Lava floor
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

    // Zone Banner popup
    if (viewPlayer.zoneBannerTimer > 0 && !roundOver) {
      const alpha = Math.min(1, viewPlayer.zoneBannerTimer * 1.4);
      c.save();
      c.globalAlpha = alpha;
      c.font = '900 18px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 5;
      c.strokeText(viewPlayer.zoneBanner, vw / 2, 92);
      c.fillStyle = '#fde047';
      c.fillText(viewPlayer.zoneBanner, vw / 2, 92);
      c.restore();
    }

    // Per-viewport HUD pill (below top-center mode pill)
    c.save();
    const progress = Math.min(100, Math.round((viewPlayer.x / Math.max(1, goal.x)) * 100));
    const dashIcon = viewPlayer.dashReady ? '⚡' : '·';
    const flowIcon = viewPlayer.flow >= 2 ? ` 🔥x${viewPlayer.flow}` : '';
    const crownPart = mode === '2p' ? ` • 👑 ${viewPlayer.crowns}/${FIRST_TO_WINS}` : ` • ⏱ ${formatTime(raceTime)}`;
    const hud = `${viewPlayer.label} • ${progress}% • 💎 ${viewPlayer.takenGems.size}/${gems.length} • ${dashIcon}${flowIcon}${crownPart}`;
    c.font = 'bold 14px system-ui, -apple-system, sans-serif';
    const pw = Math.min(vw - 20, Math.max(180, c.measureText(hud).width + 24));
    const hudY = mode === '1p' ? 52 : 52;
    c.fillStyle = 'rgba(15, 23, 42, 0.76)';
    c.strokeStyle = viewPlayer.color;
    c.lineWidth = 2.5;
    c.beginPath();
    c.roundRect((vw - pw) / 2, hudY, pw, 30, 15);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(hud, vw / 2, hudY + 15);
    c.restore();

    // Controls hint before moving
    if (!raceStarted && !roundOver) {
      c.save();
      const hint =
        mode === '1p'
          ? 'Move: A/D or ←/→  •  Jump: W / Space / ↑  •  Air Dash: S / Shift / ↓'
          : viewPlayer.id === 1
            ? 'P1: A/D Move • W Jump • S/Shift Dash'
            : 'P2: ←/→ Move • ↑ Jump • ↓ Dash';
      c.font = 'bold 13px system-ui, sans-serif';
      const hw = Math.min(vw - 24, c.measureText(hint).width + 24);
      c.fillStyle = 'rgba(15, 23, 42, 0.72)';
      c.beginPath();
      c.roundRect((vw - hw) / 2, height - 86, hw, 28, 14);
      c.fill();
      c.fillStyle = '#fef08a';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(hint, vw / 2, height - 72);
      c.restore();
    }

    c.restore();
  }

  function renderFinishOverlay(c) {
    if (!finishSummary) return;

    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.78)';
    c.fillRect(0, 0, width, height);

    const cardW = Math.min(440, width - 36);
    const cardH = mode === '1p' ? 290 : 250;
    const cx = (width - cardW) / 2;
    const cy = (height - cardH) / 2;

    c.fillStyle = '#1e1b4b';
    c.strokeStyle = '#facc15';
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(cx, cy, cardW, cardH, 20);
    c.fill();
    c.stroke();

    c.textAlign = 'center';
    c.textBaseline = 'middle';

    c.font = '900 26px system-ui, sans-serif';
    c.fillStyle = '#fde047';
    c.fillText(finishSummary.title, width / 2, cy + 38);

    if (mode === '1p') {
      const starStr = '★'.repeat(finishSummary.stars) + '☆'.repeat(3 - finishSummary.stars);
      c.font = '900 32px system-ui, sans-serif';
      c.fillStyle = '#facc15';
      c.fillText(starStr, width / 2, cy + 80);

      c.font = 'bold 15px system-ui, sans-serif';
      c.fillStyle = finishSummary.isNewBest ? '#4ade80' : '#e2e8f0';
      const bestLabel = finishSummary.isNewBest
        ? `Time: ${formatTime(finishSummary.time)}  •  NEW BEST!`
        : `Time: ${formatTime(finishSummary.time)}  •  Best: ${formatTime(finishSummary.bestTime)}`;
      c.fillText(bestLabel, width / 2, cy + 118);

      const checks = [
        `${finishSummary.beatPar ? '✅' : '⬜'} Beat Par (${formatTime(finishSummary.parTime)})`,
        `${finishSummary.allGems ? '✅' : '⬜'} All Crown Gems (${finishSummary.gems}/${finishSummary.totalGems})`,
        `${finishSummary.zeroFalls ? '✅' : '⬜'} Zero Falls (${finishSummary.falls} falls)`,
      ];
      c.font = '600 14px system-ui, sans-serif';
      checks.forEach((line, idx) => {
        c.fillStyle = line.startsWith('✅') ? '#86efac' : '#cbd5e1';
        c.fillText(line, width / 2, cy + 148 + idx * 24);
      });
    } else {
      c.font = 'bold 18px system-ui, sans-serif';
      c.fillStyle = '#ffffff';
      c.fillText(
        `Score: P1 👑${finishSummary.p1Crowns}  —  P2 👑${finishSummary.p2Crowns}`,
        width / 2,
        cy + 88
      );
      c.font = '600 15px system-ui, sans-serif';
      c.fillStyle = '#cbd5e1';
      c.fillText(
        `Time: ${formatTime(finishSummary.time)}  •  Gems: ${finishSummary.gems}/${finishSummary.totalGems}  •  Falls: ${finishSummary.falls}`,
        width / 2,
        cy + 126
      );
    }

    // Buttons
    const btnY = cy + cardH - 58;
    const btnW = 165;
    const btnH = 40;
    primaryBtnRect = { x: width / 2 - btnW - 8, y: btnY, w: btnW, h: btnH };
    secondaryBtnRect = { x: width / 2 + 8, y: btnY, w: btnW, h: btnH };

    c.fillStyle = '#22c55e';
    c.beginPath();
    c.roundRect(primaryBtnRect.x, primaryBtnRect.y, primaryBtnRect.w, primaryBtnRect.h, 12);
    c.fill();
    c.fillStyle = '#052e16';
    c.font = '900 15px system-ui, sans-serif';
    c.fillText(
      matchOver ? 'PLAY AGAIN' : `COURSE ${course + 1} →`,
      primaryBtnRect.x + primaryBtnRect.w / 2,
      primaryBtnRect.y + primaryBtnRect.h / 2
    );

    c.fillStyle = '#334155';
    c.beginPath();
    c.roundRect(secondaryBtnRect.x, secondaryBtnRect.y, secondaryBtnRect.w, secondaryBtnRect.h, 12);
    c.fill();
    c.fillStyle = '#f8fafc';
    c.fillText(
      'RETRY (R)',
      secondaryBtnRect.x + secondaryBtnRect.w / 2,
      secondaryBtnRect.y + secondaryBtnRect.h / 2
    );

    c.restore();
  }

  function render(c) {
    if (mode === '1p') {
      renderViewport(c, players[0], 0, width);
    } else {
      const halfW = width / 2;
      renderViewport(c, players[0], 0, halfW);
      renderViewport(c, players[1], halfW, halfW);

      c.save();
      c.fillStyle = '#fef08a';
      c.fillRect(halfW - 2, 0, 4, height);
      c.restore();
    }

    // Top-center clickable Mode & Course pill
    c.save();
    const rec = records.courses[`c${course}`];
    const bestBit = mode === '1p' && rec ? ` • Best ${formatTime(rec.bestTime)}` : '';
    const pillText = `COURSE ${course} • ${mode === '2p' ? '2P RACE' : '1P TIME TRIAL'}${bestBit}  [Switch]`;
    c.font = 'bold 13px system-ui, sans-serif';
    const bw = Math.min(width - 24, c.measureText(pillText).width + 26);
    modeBtnRect = { x: (width - bw) / 2, y: 10, w: bw, h: 30 };

    c.fillStyle = 'rgba(15, 23, 42, 0.86)';
    c.strokeStyle = '#fb923c';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(modeBtnRect.x, modeBtnRect.y, modeBtnRect.w, modeBtnRect.h, 15);
    c.fill();
    c.stroke();

    c.fillStyle = '#fef08a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(pillText, width / 2, modeBtnRect.y + modeBtnRect.h / 2);
    c.restore();

    if (roundOver) {
      renderFinishOverlay(c);
    } else {
      primaryBtnRect = null;
      secondaryBtnRect = null;
    }
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  return { update, render, resize, reset };
}
