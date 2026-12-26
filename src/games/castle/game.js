import { audio } from '../../shared/audio.js';
import { spawnBurst, spawnExplosion } from '../../shared/effects.js';

/**
 * Castle Defense: Ground Battle + Towers + Friendly Giant Monster!
 * - 6 hooded archers on the castle towers firing golden arrows.
 * - Golden knights & cavalry fighting directly on the battlefield (Hero 1 Arrows, Hero 2 WASD — immortal!).
 * - Giant friendly Cyan Monster battling on YOUR side against the Demon Troll & Big Pink Monster!
 * - Everyone has visible health bars and shouts comic battle cries!
 */
export function createCastleState() {
  const castle = {
    rect: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight },
    hp: 150,
    maxHp: 150,
    wave: 1,
    kills: 0,
    archers: [],
    soldiers: [],
    orcs: [],
    arrows: [],
    enemyArrows: [],
    popTexts: [],
    keys: new Set(),
    spawnTimer: 1.6,
    reinforceTimer: 1.5,
    gameOver: false,
  };
  resetCastle(castle);
  return castle;
}

export function resetCastle(castle) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  castle.rect = { x: 0, y: 0, w, h };
  castle.hp = 150;
  castle.maxHp = 150;
  castle.wave = 1;
  castle.kills = 0;
  castle.orcs = [];
  castle.arrows = [];
  castle.enemyArrows = [];
  castle.popTexts = [];
  castle.spawnTimer = 1.6;
  castle.reinforceTimer = 1.5;
  castle.gameOver = false;

  // Fewer archers on the castle wall (6 clean defenders!)
  castle.archers = [];
  for (let i = 0; i < 6; i++) {
    castle.archers.push({
      x: 112,
      y: 72 + (i / 5) * Math.max(180, h - 144),
      hp: 50,
      maxHp: 50,
      timer: 0.2 + i * 0.14,
      pull: 0,
      sayText: '',
      sayTimer: 0,
    });
  }

  // Ground army: 2 immortal Hero Knights + TWO HUGE FRIENDLY GIANTS + 45 golden knights!
  castle.soldiers = [
    { id: 'hero1', hero: true, mounted: true, ctrl: 'arrows', x: 310, y: h * 0.40, hp: 100, maxHp: 100, color: '#38bdf8', slash: 0, cd: 0, sayText: '', sayTimer: 0 },
    { id: 'hero2', hero: true, mounted: true, ctrl: 'wasd', x: 310, y: h * 0.60, hp: 100, maxHp: 100, color: '#fbbf24', slash: 0, cd: 0, sayText: '', sayTimer: 0 },
    { id: 'giant1', hero: true, monster: true, x: 400, y: h * 0.34, hp: 2500, maxHp: 2500, color: '#06b6d4', slash: 0, cd: 0, sayText: 'GIANT POWER!', sayTimer: 2.2 },
    { id: 'giant2', hero: true, monster: true, x: 400, y: h * 0.66, hp: 2500, maxHp: 2500, color: '#22d3ee', slash: 0, cd: 0, sayText: 'SMASH ORCS!', sayTimer: 2.2 },
  ];

  for (let i = 0; i < 45; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    castle.soldiers.push({
      id: 'k' + i,
      hero: false,
      mounted: i % 3 === 0,
      x: 190 + col * 38,
      y: 66 + (row / 14) * Math.max(180, h - 132),
      hp: 65,
      maxHp: 65,
      color: '#f59e0b',
      slash: 0,
      cd: 0,
      sayText: '',
      sayTimer: 0,
    });
  }

  // Opening siege: Orcs, Black Orcs, Trolls, Arrow Demons & Demon Troll Boss! (NO pink monster)
  for (let i = 0; i < 7; i++) {
    spawnEnemy(castle, w - 20 - i * 36, i % 3 === 0 ? 'black' : 'orc');
  }
  spawnEnemy(castle, w - 50, 'arrowdemon');
  spawnEnemy(castle, w - 115, 'troll');
  spawnEnemy(castle, w - 20, 'demon');
}

export function resizeCastle(castle) {
  castle.rect = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
}

function spawnEnemy(castle, startX = null, forceType = null) {
  const { w, h } = castle.rect;
  const x = startX ?? (w + 18 + Math.random() * 50);
  const y = 78 + Math.random() * Math.max(120, h - 156);
  const roll = Math.random();
  const kind = forceType || (roll < 0.06 ? 'demon' : roll < 0.24 ? 'arrowdemon' : roll < 0.54 ? 'troll' : roll < 0.78 ? 'black' : 'orc');
  const isPink = kind === 'pinkmonster';
  const isDemon = kind === 'demon';
  const isArrowDemon = kind === 'arrowdemon';
  const isTroll = kind === 'troll';
  const isBlack = kind === 'black';
  const hp = isPink ? 950 : isDemon ? 1600 : isArrowDemon ? 42 : isTroll ? 125 : isBlack ? 42 : 24;

  castle.orcs.push({
    x,
    y: isDemon ? h * 0.5 : isPink ? h * 0.3 : y,
    hp,
    maxHp: hp,
    speed: isPink ? 38 : isDemon ? 24 : isArrowDemon ? 56 : isTroll ? 42 : isBlack ? 80 : 66 + Math.random() * 20,
    size: isPink ? 3.2 : isDemon ? 3.5 : isArrowDemon ? 1.2 : isTroll ? 2.1 : isBlack ? 1.22 : 1.0,
    wobble: Math.random() * Math.PI * 2,
    hitCd: 0,
    shootCd: 1.0 + Math.random() * 1.1,
    sayText: '',
    sayTimer: 0,
    isPink,
    isDemon,
    isArrowDemon,
    isTroll,
    isBlack,
  });
}

export function setupCastleInput(canvas, state) {
  function onDown(e) {
    if (state.mode !== 'castle' || !state.castle) return;
    audio.unlock();
    const castle = state.castle;
    if (castle.gameOver) return;

    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;

    // Tap an enemy to lightning-zap it!
    for (let i = castle.orcs.length - 1; i >= 0; i--) {
      const o = castle.orcs[i];
      if (Math.hypot(x - o.x, y - o.y) <= 34 * Math.min(2.2, o.size)) {
        o.hp -= 40;
        spawnBurst(state.effects, o.x, o.y, '#fde047', 12);
        audio.playShockwave();
        if (o.hp <= 0) killEnemy(castle, state.effects, i);
        return;
      }
    }

    // Tap the ground to spawn a golden knight right there!
    if (x > 155 && castle.soldiers.length < 55) {
      castle.soldiers.push({
        id: 's' + Math.random(),
        hero: false,
        mounted: Math.random() < 0.4,
        x,
        y: Math.max(66, Math.min(castle.rect.h - 36, y)),
        hp: 65,
        maxHp: 65,
        color: '#f59e0b',
        slash: 0.5,
        cd: 0,
        sayText: 'CHARGE!',
        sayTimer: 1.2,
      });
      spawnBurst(state.effects, x, y, '#fde047', 10);
      audio.playBounce(500, (x - castle.rect.w * 0.5) / (castle.rect.w * 0.5), 'top');
    }
  }

  canvas.addEventListener('pointerdown', onDown);
}

function killEnemy(castle, effects, index, killer = null) {
  const o = castle.orcs[index];
  castle.orcs.splice(index, 1);
  castle.kills += 1;
  if (o.isDemon || o.isPink || o.isTroll) {
    spawnExplosion(effects, o.x, o.y, o.isPink ? '#ff4fa3' : o.isDemon ? '#f97316' : '#a855f7');
    audio.playOut();
  } else {
    spawnBurst(effects, o.x, o.y, '#4ade80', 14);
    audio.playCrack(1);
  }

  // Knights multiply on kills!
  if (killer && !killer.monster && castle.soldiers.length < 55) {
    castle.soldiers.push({
      id: 'm' + Math.random(),
      hero: false,
      mounted: Math.random() < 0.35,
      x: killer.x + (Math.random() - 0.5) * 24,
      y: Math.max(66, Math.min(castle.rect.h - 36, killer.y + (Math.random() - 0.5) * 24)),
      hp: 65,
      maxHp: 65,
      color: '#f59e0b',
      slash: 0.4,
      cd: 0.15,
      sayText: '',
      sayTimer: 0,
    });
  }

  const newWave = 1 + Math.floor(castle.kills / 12);
  if (newWave > castle.wave) {
    castle.wave = newWave;
    audio.playWinner();
    castle.popTexts.push({
      x: castle.rect.w * 0.5,
      y: castle.rect.h * 0.35,
      text: `WAVE ${castle.wave}!`,
      color: '#fde047',
      age: 0,
      duration: 1.4,
    });
  }
}

export function updateCastle(castle, effects, dt) {
  const { w, h } = castle.rect;
  const gateX = 148;
  const keys = castle.keys || new Set();
  const goodLines = ['CHARGE!', 'TAKE THAT!', 'FOR THE CASTLE!', 'HAHA!'];
  const badLines = ['GRAAAH!', 'SMASH!', 'RAWR!', 'ATTACK!'];

  for (let i = castle.popTexts.length - 1; i >= 0; i--) {
    castle.popTexts[i].age += dt;
    castle.popTexts[i].y -= 32 * dt;
    if (castle.popTexts[i].age >= castle.popTexts[i].duration) castle.popTexts.splice(i, 1);
  }

  if (castle.gameOver) return;

  // Keep both player-controlled heroes alive & controllable forever!
  if (!castle.soldiers.some((s) => s.ctrl === 'arrows')) {
    castle.soldiers.unshift({ id: 'hero1', hero: true, mounted: true, ctrl: 'arrows', x: 300, y: h * 0.40, hp: 100, maxHp: 100, color: '#38bdf8', slash: 0, cd: 0, sayText: '', sayTimer: 0 });
  }
  if (!castle.soldiers.some((s) => s.ctrl === 'wasd')) {
    castle.soldiers.unshift({ id: 'hero2', hero: true, mounted: true, ctrl: 'wasd', x: 300, y: h * 0.60, hp: 100, maxHp: 100, color: '#fbbf24', slash: 0, cd: 0, sayText: '', sayTimer: 0 });
  }

  // Spawn waves of enemies
  castle.spawnTimer -= dt;
  if (castle.spawnTimer <= 0 && castle.orcs.length < 55) {
    const batch = Math.min(8, 55 - castle.orcs.length);
    for (let k = 0; k < batch; k++) {
      spawnEnemy(castle, w + 18 + k * 28);
    }
    castle.spawnTimer = Math.max(2.4, 3.6 - castle.wave * 0.14);
  }

  // Reinforce ground knights rapidly from the castle gate!
  castle.reinforceTimer -= dt;
  if (castle.reinforceTimer <= 0 && castle.soldiers.length < 75) {
    castle.reinforceTimer = 0.7;
    castle.soldiers.push({
      id: 'r' + Math.random(),
      hero: false,
      mounted: Math.random() < 0.4,
      x: gateX + 20,
      y: h * (0.32 + Math.random() * 0.36),
      hp: 65,
      maxHp: 65,
      color: '#f59e0b',
      slash: 0,
      cd: 0,
      sayText: '',
      sayTimer: 0,
    });
  }

  // Update the 6 wall archers
  for (let i = castle.archers.length - 1; i >= 0; i--) {
    const ar = castle.archers[i];
    if (ar.pull > 0) ar.pull = Math.max(0, ar.pull - dt * 3);
    if (ar.sayTimer > 0) ar.sayTimer = Math.max(0, ar.sayTimer - dt);
    ar.timer -= dt;
    if (ar.timer <= 0 && castle.orcs.length > 0) {
      ar.timer = 0.8 + Math.random() * 0.4;
      ar.pull = 1;
      let target = castle.orcs[0];
      for (const o of castle.orcs) {
        if (o.x < target.x) target = o;
      }
      const dx = target.x - ar.x;
      const dy = target.y - ar.y;
      const d = Math.hypot(dx, dy) || 1;
      castle.arrows.push({
        x: ar.x + 12,
        y: ar.y,
        vx: (dx / d) * 650,
        vy: (dy / d) * 650,
        angle: Math.atan2(dy, dx),
      });
    }
  }

  // Update friendly arrows
  for (let i = castle.arrows.length - 1; i >= 0; i--) {
    const a = castle.arrows[i];
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.x > w + 40 || a.y < -40 || a.y > h + 40) {
      castle.arrows.splice(i, 1);
      continue;
    }
    for (let j = castle.orcs.length - 1; j >= 0; j--) {
      const o = castle.orcs[j];
      if (Math.hypot(a.x - o.x, a.y - o.y) < 22 * Math.min(2.2, o.size)) {
        o.hp -= 20;
        spawnBurst(effects, a.x, a.y, '#fef08a', 5);
        castle.arrows.splice(i, 1);
        if (o.hp <= 0) killEnemy(castle, effects, j);
        break;
      }
    }
  }

  // Update ground soldiers, Heroes (Arrows/WASD), & our Friendly Giant Monster!
  for (let i = castle.soldiers.length - 1; i >= 0; i--) {
    const s = castle.soldiers[i];
    if (s.slash > 0) s.slash = Math.max(0, s.slash - dt * 3);
    if (s.cd > 0) s.cd -= dt;
    if (s.sayTimer > 0) s.sayTimer = Math.max(0, s.sayTimer - dt);

    let tx = 0;
    let ty = 0;
    const moveSpd = s.ctrl ? 300 : s.monster ? 95 : 140;

    if (s.ctrl === 'arrows') {
      if (keys.has('arrowleft')) tx -= 1;
      if (keys.has('arrowright')) tx += 1;
      if (keys.has('arrowup')) ty -= 1;
      if (keys.has('arrowdown')) ty += 1;
    } else if (s.ctrl === 'wasd') {
      if (keys.has('a')) tx -= 1;
      if (keys.has('d')) tx += 1;
      if (keys.has('w')) ty -= 1;
      if (keys.has('s')) ty += 1;
    } else if (castle.orcs.length > 0) {
      let nearest = castle.orcs[0];
      let best = Infinity;
      for (const o of castle.orcs) {
        const d = Math.hypot(o.x - s.x, o.y - s.y);
        if (d < best) {
          best = d;
          nearest = o;
        }
      }
      if (best > (s.monster ? 48 : 26)) {
        tx = nearest.x - s.x;
        ty = nearest.y - s.y;
      }
    }

    const len = Math.hypot(tx, ty);
    if (len > 0.01) {
      s.x += (tx / len) * moveSpd * dt;
      s.y += (ty / len) * moveSpd * dt;
    }
    s.x = Math.max(gateX + 12, Math.min(w - 22, s.x));
    s.y = Math.max(58, Math.min(h - 30, s.y));

    if (s.cd <= 0) {
      for (let j = castle.orcs.length - 1; j >= 0; j--) {
        const o = castle.orcs[j];
        const reach = s.monster ? 92 : s.ctrl ? 58 : 34;
        if (Math.hypot(o.x - s.x, o.y - s.y) <= reach * Math.min(2.2, o.size)) {
          s.cd = s.monster ? 0.35 : s.ctrl ? 0.18 : 0.48;
          s.slash = 1;
          const dmg = o.isDemon || o.isPink ? (s.monster ? 140 : s.ctrl ? 95 : 18) : (s.ctrl || s.monster ? 9999 : 18);
          o.hp -= dmg;
          o.x += o.isDemon || o.isPink ? 5 : 18;
          if (!s.sayTimer && Math.random() < 0.14) {
            s.sayText = s.monster ? 'SMASH!' : goodLines[Math.floor(Math.random() * goodLines.length)];
            s.sayTimer = 1.2;
          }
          spawnBurst(effects, (s.x + o.x) * 0.5, (s.y + o.y) * 0.5, s.monster ? '#22d3ee' : '#fde047', s.monster ? 12 : 6);
          if (o.hp <= 0) killEnemy(castle, effects, j, s);
          break;
        }
      }
    }
  }

  // Update invading enemies
  for (let i = castle.orcs.length - 1; i >= 0; i--) {
    const o = castle.orcs[i];
    o.wobble += dt * 7;
    if (o.hitCd > 0) o.hitCd -= dt;
    if (o.sayTimer > 0) o.sayTimer = Math.max(0, o.sayTimer - dt);
    if (!o.sayTimer && Math.random() < (o.isDemon || o.isPink ? 0.01 : 0.004)) {
      o.sayText = badLines[Math.floor(Math.random() * badLines.length)];
      o.sayTimer = 1.4;
    }

    const stopX = o.isArrowDemon ? Math.min(w - 110, 560) : gateX + 16;
    if (o.x > stopX) {
      o.x -= o.speed * dt;
      o.y += Math.sin(o.wobble) * 16 * dt;
    } else if (!o.isArrowDemon && o.hitCd <= 0) {
      o.hitCd = 0.9;
      const dmg = o.isDemon || o.isPink ? 9 : 4;
      castle.hp = Math.max(0, castle.hp - dmg);
      effects.shake = Math.min(12, effects.shake + 4);
      spawnBurst(effects, gateX, o.y, '#ef4444', 6);
      audio.playCrack(1);
      if (castle.hp <= 0) {
        castle.gameOver = true;
        spawnExplosion(effects, gateX, h * 0.5, '#ef4444');
        audio.playOut();
      }
    }

    // Arrow Demons shoot red arrows at your ground soldiers!
    if (o.isArrowDemon && castle.soldiers.length > 0) {
      o.shootCd = (o.shootCd ?? 1.5) - dt;
      if (o.shootCd <= 0) {
        o.shootCd = 1.7 + Math.random() * 0.8;
        const target = castle.soldiers[Math.floor(Math.random() * castle.soldiers.length)];
        const dx = target.x - o.x;
        const dy = target.y - o.y;
        const d = Math.hypot(dx, dy) || 1;
        castle.enemyArrows.push({
          x: o.x - 10,
          y: o.y,
          vx: (dx / d) * 420,
          vy: (dy / d) * 420,
          angle: Math.atan2(dy, dx),
        });
      }
    }
  }

  // Incoming demon arrows damage non-hero ground knights
  for (let i = castle.enemyArrows.length - 1; i >= 0; i--) {
    const a = castle.enemyArrows[i];
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.x < -30 || a.x > w + 30 || a.y < -30 || a.y > h + 30) {
      castle.enemyArrows.splice(i, 1);
      continue;
    }
    for (let j = castle.soldiers.length - 1; j >= 0; j--) {
      const s = castle.soldiers[j];
      if (s.hero) continue;
      if (Math.hypot(a.x - s.x, a.y - s.y) < 18) {
        s.hp -= 20;
        spawnBurst(effects, a.x, a.y, '#ef4444', 5);
        castle.enemyArrows.splice(i, 1);
        if (s.hp <= 0) castle.soldiers.splice(j, 1);
        break;
      }
    }
  }
}

export function renderCastle(ctx, width, height, box, castle, effects) {
  const gateX = 148;

  // Dramatic Snowy Mountain Pass battlefield!
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#0f172a');
  skyGrad.addColorStop(0.28, '#1e3a5f');
  skyGrad.addColorStop(0.45, '#475569');
  skyGrad.addColorStop(1, '#334155');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Towering snow-capped mountain peaks along the horizon!
  const peaks = [
    { x: 0.08, h: 0.28, w: 0.22 },
    { x: 0.28, h: 0.36, w: 0.24 },
    { x: 0.50, h: 0.42, w: 0.28 },
    { x: 0.72, h: 0.34, w: 0.25 },
    { x: 0.92, h: 0.30, w: 0.22 },
  ];
  for (const pk of peaks) {
    const px = pk.x * width;
    const py = height * (0.48 - pk.h * 0.65);
    const pw = pk.w * width;
    const baseY = height * 0.5;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.5, baseY);
    ctx.lineTo(px, py);
    ctx.lineTo(px + pw * 0.5, baseY);
    ctx.closePath();
    ctx.fill();

    // Crisp snowy peak cap!
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - pw * 0.16, py + (baseY - py) * 0.34);
    ctx.lineTo(px - pw * 0.05, py + (baseY - py) * 0.28);
    ctx.lineTo(px + pw * 0.04, py + (baseY - py) * 0.36);
    ctx.lineTo(px + pw * 0.16, py + (baseY - py) * 0.30);
    ctx.closePath();
    ctx.fill();
  }

  // Rocky alpine slope ground
  const slope = ctx.createLinearGradient(0, height * 0.44, 0, height);
  slope.addColorStop(0, '#475569');
  slope.addColorStop(0.5, '#64748b');
  slope.addColorStop(1, '#334155');
  ctx.fillStyle = slope;
  ctx.fillRect(0, height * 0.44, width, height * 0.56);

  // Subtle snowy patches across the mountain pass
  ctx.fillStyle = 'rgba(241, 245, 249, 0.16)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(220 + i * (width / 6), height * (0.58 + (i % 2) * 0.18), 95, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Winding stone cliff path leading up to the mountain fortress!
  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.fillRect(gateX - 10, height * 0.42, width, height * 0.22);

  // Gently drifting snow particles!
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  const tSnow = performance.now() * 0.001;
  for (let i = 0; i < 36; i++) {
    const sx = ((i * 97 + tSnow * (28 + (i % 5) * 8)) % width);
    const sy = ((i * 53 + tSnow * (44 + (i % 4) * 14)) % height);
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + (i % 3) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCastleFortress(ctx, gateX, height, castle.hp / castle.maxHp);

  // Flying arrows
  ctx.save();
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const a of castle.arrows) {
    ctx.save();
    ctx.strokeStyle = '#fef08a';
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = '#ff4d4d';
  for (const a of castle.enemyArrows) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 6 tower archers
  for (const ar of castle.archers) {
    drawArcher(ctx, ar);
  }

  // Ground soldiers, Heroes, & Friendly Giant Monster
  for (const s of castle.soldiers) {
    if (s.monster) drawFriendlyMonster(ctx, s);
    else drawKnight(ctx, s);
  }

  // Invading monsters, Demon Troll, Big Pink Monster, Orcs
  for (const o of castle.orcs) {
    drawOrc(ctx, o);
  }

  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    const alpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color || '#fde047';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius || 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Top HUD
  ctx.save();
  ctx.fillStyle = 'rgba(10, 20, 38, 0.85)';
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 220, 10, 440, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '800 17px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.fillText(`WAVE ${castle.wave}`, width * 0.5 - 150, 32);
  ctx.fillStyle = castle.hp > 50 ? '#4ade80' : '#f87171';
  ctx.fillText(`WALL ${castle.hp}`, width * 0.5 - 45, 32);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`KNIGHTS ${castle.soldiers.length}`, width * 0.5 + 65, 32);
  ctx.fillStyle = '#93c5fd';
  ctx.fillText(`KILLS ${castle.kills}`, width * 0.5 + 165, 32);

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.fillText('Heroes: WASD & ARROWS (immortal!) · Tap ground to spawn knights or zap monsters!', width * 0.5, 68);
  ctx.restore();

  for (const pt of castle.popTexts) {
    ctx.save();
    ctx.font = '900 38px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 6;
    ctx.strokeText(pt.text, pt.x, pt.y);
    ctx.fillStyle = pt.color;
    ctx.fillText(pt.text, pt.x, pt.y);
    ctx.restore();
  }

  if (castle.gameOver) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '900 48px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f87171';
    ctx.fillText('CASTLE FALLEN!', width * 0.5, height * 0.45);
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`Press R to defend again! (${castle.kills} defeated)`, width * 0.5, height * 0.54);
    ctx.restore();
  }
}

function drawCastleFortress(ctx, gateX, height, hpRatio) {
  ctx.save();
  const stone = ctx.createLinearGradient(0, 0, gateX, 0);
  stone.addColorStop(0, '#334155');
  stone.addColorStop(1, '#64748b');
  ctx.fillStyle = stone;
  ctx.fillRect(0, 0, gateX, height);

  ctx.fillStyle = '#94a3b8';
  for (let y = 10; y < height - 20; y += 38) {
    ctx.fillRect(gateX - 10, y, 16, 22);
  }

  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(gateX - 42, height * 0.41, 42, height * 0.18, 10);
  ctx.fill();
  ctx.stroke();

  for (const ty of [height * 0.22, height * 0.72]) {
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gateX - 38, ty, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(gateX - 38, ty - 2);
    ctx.lineTo(gateX - 38, ty - 22);
    ctx.lineTo(gateX - 12, ty - 14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(14, 16, 12, height - 32);
  ctx.fillStyle = hpRatio > 0.35 ? '#4ade80' : '#ef4444';
  const fillH = Math.max(0, (height - 32) * hpRatio);
  ctx.fillRect(14, 16 + (height - 32 - fillH), 12, fillH);
  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, ratio, color = '#4ade80') {
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillRect(x - w * 0.5, y, w, 4.5);
  ctx.fillStyle = color;
  ctx.fillRect(x - w * 0.5, y, w * Math.max(0, Math.min(1, ratio)), 4.5);
}

function drawMiniBubble(ctx, x, y, text, bg, fg) {
  ctx.save();
  ctx.font = '800 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 10;
  const bh = 16;
  ctx.fillStyle = bg;
  ctx.strokeStyle = fg;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - bw * 0.5, y - bh * 0.5, bw, bh, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawArcher(ctx, ar) {
  ctx.save();
  ctx.translate(ar.x, ar.y);
  ctx.fillStyle = '#059669';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-8, -7, 16, 16, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5c6a5';
  ctx.beginPath();
  ctx.arc(0, -10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.beginPath();
  ctx.arc(0, -12, 7.2, Math.PI, 0);
  ctx.fill();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(9, 0, 11, -1.05, 1.05);
  ctx.stroke();
  ctx.restore();
}

function drawFriendlyMonster(ctx, m) {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(4.2, 4.2);

  // Cyan smash wave on attack!
  if (m.slash > 0.1) {
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(8, 0, 22, -1.0, 1.0);
    ctx.stroke();
  }

  // Fluffy giant cyan friendly monster body!
  ctx.fillStyle = '#06b6d4';
  ctx.strokeStyle = '#ecfeff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-14, -10, 28, 24, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.arc(0, -13, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute glowing horns
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-6, -20);
  ctx.lineTo(-12, -28);
  ctx.moveTo(6, -20);
  ctx.lineTo(12, -28);
  ctx.stroke();

  // Happy brave eyes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-3.5, -14, 2.2, 0, Math.PI * 2);
  ctx.arc(4.5, -14, 2.2, 0, Math.PI * 2);
  ctx.fill();

  drawHealthBar(ctx, 0, -32, 24, m.hp / m.maxHp, '#22d3ee');
  if (m.sayTimer > 0 && m.sayText) {
    drawMiniBubble(ctx, 0, -48, m.sayText, '#083344', '#a5f3fc');
  }
  ctx.restore();
}

function drawKnight(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  const scale = s.hero ? 1.25 : 0.95;
  ctx.scale(scale, scale);

  if (s.hero) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, s.mounted ? 4 : 0, s.mounted ? 24 : 19, 0, Math.PI * 2);
    ctx.stroke();

    if (s.ctrl) {
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(s.ctrl === 'wasd' ? 'WASD' : 'ARROWS', 0, -28);
    }
  }

  if (s.mounted) {
    ctx.save();
    ctx.translate(0, 10);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 5); ctx.lineTo(-14, 15);
    ctx.moveTo(-4, 5); ctx.lineTo(-2, 15);
    ctx.moveTo(6, 5); ctx.lineTo(9, 15);
    ctx.moveTo(12, 5); ctx.lineTo(15, 14);
    ctx.stroke();
    ctx.fillStyle = s.hero ? '#92400e' : '#a16207';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-17, -6, 33, 14, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(10, -16, 10, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.translate(-1, -7);
  }

  if (s.slash > 0.1) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(6, 0, 22, -0.9, 0.9);
    ctx.stroke();
  }

  // Broadsword
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(10, -18, 4.5, 18);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(6, -2, 12.5, 3.5);

  // Golden armor torso
  const grad = ctx.createLinearGradient(-10, -8, 10, 10);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.5, s.hero ? s.color : '#f59e0b');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-10, -8, 20, 18, 6);
  ctx.fill();
  ctx.stroke();

  // Shield
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, -6); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.lineTo(-10.5, 12); ctx.lineTo(-16, 6); ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden helmet
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, -10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(1, -12, 7, 3.5);

  drawHealthBar(ctx, 0, -25, 22, s.hp / s.maxHp, s.hero ? '#38bdf8' : '#4ade80');
  if (s.sayTimer > 0 && s.sayText) {
    drawMiniBubble(ctx, 0, -42, s.sayText, '#ffffff', '#0f172a');
  }
  ctx.restore();
}

function drawOrc(ctx, o) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.size, o.size);

  ctx.fillStyle = o.isPink ? '#ff4fa3' : o.isDemon ? '#450a0a' : o.isArrowDemon ? '#7f1d1d' : o.isTroll ? '#5b21b6' : o.isBlack ? '#0f172a' : '#22c55e';
  ctx.strokeStyle = o.isPink ? '#ffd1e8' : o.isDemon ? '#f97316' : o.isArrowDemon ? '#ef4444' : o.isTroll ? '#1e1b4b' : o.isBlack ? '#ef4444' : '#052e16';
  ctx.lineWidth = o.isDemon || o.isPink ? 2.6 : 2;
  ctx.beginPath();
  ctx.roundRect(-13, -10, 26, 22, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = o.isPink ? '#ff7ac0' : o.isDemon ? '#7f1d1d' : o.isArrowDemon ? '#991b1b' : o.isTroll ? '#7c3aed' : o.isBlack ? '#1e293b' : '#4ade80';
  ctx.beginPath();
  ctx.arc(0, -12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (o.isDemon || o.isArrowDemon) {
    ctx.strokeStyle = o.isArrowDemon ? '#f87171' : '#fb923c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-7, -18); ctx.quadraticCurveTo(-15, -28, -8, -32);
    ctx.moveTo(7, -18); ctx.quadraticCurveTo(15, -28, 8, -32);
    ctx.stroke();
  }

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(-4, -13, 2.2, 0, Math.PI * 2);
  ctx.arc(2, -13, 2.2, 0, Math.PI * 2);
  ctx.fill();

  if (o.isArrowDemon) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-12, 0, 12, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 2); ctx.lineTo(-20, -12);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(-20, -12, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHealthBar(ctx, 0, -28, 24, o.hp / o.maxHp, o.isPink ? '#ff4fa3' : o.isDemon ? '#f97316' : '#ef4444');
  if (o.sayTimer > 0 && o.sayText) {
    drawMiniBubble(ctx, 0, -46, o.sayText, '#1e1b4b', o.isPink ? '#ff99cc' : '#fca5a5');
  }
  ctx.restore();
}
