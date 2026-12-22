import { audio } from './audio.js';
import { spawnBurst, spawnExplosion } from './effects.js';

/**
 * Castle Defense: Archer Tower Siege!
 * - ALL defenders are hooded archers positioned inside the stone castle towers.
 * - Everyone (archers, demons, trolls, orcs) has a visible HP bar and can fall in battle!
 * - Hero Archer 1 (Arrow Keys) & Hero Archer 2 (WASD) slide along the wall & fire rapid golden volleys.
 * - Tap inside the castle to recruit a fresh archer, or tap any enemy to zap it with lightning!
 * - Massive siege waves of Arrow Demons, Black Orcs, Purple Trolls, and the Colossal Demon Troll Boss!
 */
export function createCastleState() {
  const castle = {
    rect: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight },
    hp: 150,
    maxHp: 150,
    wave: 1,
    kills: 0,
    archers: [],
    orcs: [],
    arrows: [],
    enemyArrows: [],
    popTexts: [],
    keys: new Set(),
    spawnTimer: 0.4,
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
  castle.spawnTimer = 1.4;
  castle.gameOver = false;

  // ALL defenders are archers standing inside the castle towers!
  castle.archers = [
    // Two Player-Controlled Hero Archers (slide up & down the wall and rapid-fire!)
    { hero: true, ctrl: 'arrows', x: 122, y: h * 0.36, hp: 100, maxHp: 100, timer: 0.1, pull: 0, color: '#38bdf8' },
    { hero: true, ctrl: 'wasd', x: 122, y: h * 0.64, hp: 100, maxHp: 100, timer: 0.1, pull: 0, color: '#fbbf24' },
  ];

  // Plus 24 AI tower archers lined up cleanly in two staggered rows!
  const count = 24;
  for (let i = 0; i < count; i++) {
    castle.archers.push({
      hero: false,
      x: i % 2 === 0 ? 70 : 112,
      y: 54 + (i / (count - 1)) * Math.max(180, h - 108),
      hp: 45,
      maxHp: 45,
      timer: 0.1 + i * 0.05,
      pull: 0,
      color: '#059669',
    });
  }

  // Pack 6 archers right inside the TOP TOWER circle!
  const topTowerY = h * 0.22;
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    castle.archers.push({
      hero: false,
      x: 110 + Math.cos(a) * 20,
      y: topTowerY + Math.sin(a) * 20,
      hp: 45,
      maxHp: 45,
      timer: 0.15 + i * 0.08,
      pull: 0,
      color: '#10b981',
    });
  }

  // Opening siege wave: demons, arrow demons, black orcs, trolls & the colossal Demon Troll!
  for (let i = 0; i < 8; i++) {
    spawnEnemy(castle, w - 20 - i * 32, i % 3 === 0 ? 'black' : 'orc');
  }
  spawnEnemy(castle, w - 45, 'arrowdemon');
  spawnEnemy(castle, w - 95, 'arrowdemon');
  spawnEnemy(castle, w - 135, 'troll');
  spawnEnemy(castle, w - 20, 'demon');
  spawnEnemy(castle, w - 85, 'pinkmonster');
}

export function resizeCastle(castle) {
  castle.rect = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
}

function spawnEnemy(castle, startX = null, forceType = null) {
  const { w, h } = castle.rect;
  const x = startX ?? (w + 18 + Math.random() * 50);
  const y = 78 + Math.random() * Math.max(120, h - 156);
  const roll = Math.random();
  const kind = forceType || (roll < 0.08 ? 'pinkmonster' : roll < 0.14 ? 'demon' : roll < 0.34 ? 'arrowdemon' : roll < 0.60 ? 'troll' : roll < 0.82 ? 'black' : 'orc');
  const isPink = kind === 'pinkmonster';
  const isDemon = kind === 'demon';
  const isArrowDemon = kind === 'arrowdemon';
  const isTroll = kind === 'troll';
  const isBlack = kind === 'black';
  const hp = isPink ? 950 : isDemon ? 1600 : isArrowDemon ? 40 : isTroll ? 120 : isBlack ? 42 : 24;

  castle.orcs.push({
    x,
    y: isDemon ? h * 0.5 : isPink ? h * 0.32 : y,
    hp,
    maxHp: hp,
    speed: isPink ? 36 : isDemon ? 24 : isArrowDemon ? 56 : isTroll ? 42 : isBlack ? 80 : 66 + Math.random() * 20,
    size: isPink ? 3.2 : isDemon ? 3.5 : isArrowDemon ? 1.2 : isTroll ? 2.1 : isBlack ? 1.22 : 1.0,
    wobble: Math.random() * Math.PI * 2,
    hitCd: 0,
    shootCd: 1.0 + Math.random() * 1.1,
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

    // Tap inside the castle wall to recruit a fresh archer!
    if (x < 155 && castle.archers.length < 24) {
      castle.archers.push({
        hero: false,
        x: Math.max(48, Math.min(124, x)),
        y: Math.max(60, Math.min(castle.rect.h - 40, y)),
        hp: 45,
        maxHp: 45,
        timer: 0.25,
        pull: 0.8,
        color: '#059669',
      });
      spawnBurst(state.effects, x, y, '#4ade80', 10);
      audio.playBounce(500, -0.7, 'top');
      return;
    }

    // Tap any demon/orc/troll on the battlefield to zap it with lightning!
    for (let i = castle.orcs.length - 1; i >= 0; i--) {
      const o = castle.orcs[i];
      if (Math.hypot(x - o.x, y - o.y) <= 34 * Math.min(2.2, o.size)) {
        o.hp -= 35;
        spawnBurst(state.effects, o.x, o.y, '#fde047', 12);
        audio.playShockwave();
        if (o.hp <= 0) killEnemy(castle, state.effects, i);
        break;
      }
    }
  }

  canvas.addEventListener('pointerdown', onDown);
}

function killEnemy(castle, effects, index) {
  const o = castle.orcs[index];
  castle.orcs.splice(index, 1);
  castle.kills += 1;
  if (o.isDemon || o.isTroll) {
    spawnExplosion(effects, o.x, o.y, o.isDemon ? '#f97316' : '#a855f7');
    audio.playOut();
  } else {
    spawnBurst(effects, o.x, o.y, o.isArrowDemon ? '#ef4444' : '#4ade80', 14);
    audio.playCrack(1);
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

  for (let i = castle.popTexts.length - 1; i >= 0; i--) {
    castle.popTexts[i].age += dt;
    castle.popTexts[i].y -= 32 * dt;
    if (castle.popTexts[i].age >= castle.popTexts[i].duration) castle.popTexts.splice(i, 1);
  }

  if (castle.gameOver) return;

  // Massive waves of 10 enemies marching toward the archer castle!
  castle.spawnTimer -= dt;
  if (castle.spawnTimer <= 0 && castle.orcs.length < 70) {
    const batch = Math.min(10, 70 - castle.orcs.length);
    for (let k = 0; k < batch; k++) {
      spawnEnemy(castle, w + 18 + k * 28);
    }
    castle.spawnTimer = Math.max(2.0, 3.3 - castle.wave * 0.14);
  }

  const archerLines = ['FIRE!', 'HOLD THE WALL!', 'TAKE THAT!', 'FOR THE CASTLE!', 'NICE SHOT!'];
  const enemyLines = ['GRAAAH!', 'SMASH!', 'RAWR!', 'ATTACK!', 'CHAAARGE!'];

    // Auto-respawn either player-controlled Hero Archer if somehow missing!
  if (!castle.archers.some((a) => a.ctrl === 'arrows')) {
    castle.archers.unshift({ hero: true, ctrl: 'arrows', x: 122, y: h * 0.36, hp: 100, maxHp: 100, timer: 0.1, pull: 0, color: '#38bdf8' });
  }
  if (!castle.archers.some((a) => a.ctrl === 'wasd')) {
    castle.archers.unshift({ hero: true, ctrl: 'wasd', x: 122, y: h * 0.64, hp: 100, maxHp: 100, timer: 0.1, pull: 0, color: '#fbbf24' });
  }

  // Update ALL castle tower archers (ONLY attack from inside the castle!)
  for (let i = castle.archers.length - 1; i >= 0; i--) {
    const ar = castle.archers[i];
    if (ar.pull > 0) ar.pull = Math.max(0, ar.pull - dt * 3);
    if (ar.sayTimer > 0) ar.sayTimer = Math.max(0, ar.sayTimer - dt);

    // Move hero archers smoothly up & down inside the tower wall!
    const moveSpd = 320;
    if (ar.ctrl === 'arrows') {
      if (keys.has('arrowup')) ar.y -= moveSpd * dt;
      if (keys.has('arrowdown')) ar.y += moveSpd * dt;
      if (keys.has('arrowleft')) ar.x -= moveSpd * 0.6 * dt;
      if (keys.has('arrowright')) ar.x += moveSpd * 0.6 * dt;
    } else if (ar.ctrl === 'wasd') {
      if (keys.has('w')) ar.y -= moveSpd * dt;
      if (keys.has('s')) ar.y += moveSpd * dt;
      if (keys.has('a')) ar.x -= moveSpd * 0.6 * dt;
      if (keys.has('d')) ar.x += moveSpd * 0.6 * dt;
    }
    ar.x = Math.max(46, Math.min(gateX - 22, ar.x));
    ar.y = Math.max(58, Math.min(h - 32, ar.y));

    // Shoot glowing golden arrows from the tower at approaching enemies!
    ar.timer -= dt;
    if (ar.timer <= 0 && castle.orcs.length > 0) {
      ar.timer = ar.hero ? 0.24 : (0.68 + Math.random() * 0.35);
      ar.pull = 1;
      if (Math.random() < (ar.hero ? 0.14 : 0.08)) {
        ar.sayText = archerLines[Math.floor(Math.random() * archerLines.length)];
        ar.sayTimer = 1.4;
      }
      let target = castle.orcs[0];
      let bestScore = Infinity;
      for (const o of castle.orcs) {
        const score = Math.abs(o.y - ar.y) * 0.5 + o.x * 0.5;
        if (score < bestScore) {
          bestScore = score;
          target = o;
        }
      }
      const dx = target.x - ar.x;
      const dy = target.y - ar.y;
      const d = Math.hypot(dx, dy) || 1;
      const spd = ar.hero ? 760 : 650;
      castle.arrows.push({
        x: ar.x + 12,
        y: ar.y,
        vx: (dx / d) * spd,
        vy: (dy / d) * spd,
        angle: Math.atan2(dy, dx),
        damage: ar.hero ? 34 : 18,
        hero: ar.hero,
      });
    }
  }

  // Update friendly archer arrows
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
        o.hp -= a.damage;
        spawnBurst(effects, a.x, a.y, a.hero ? '#fde047' : '#fef9c3', 5);
        castle.arrows.splice(i, 1);
        if (o.hp <= 0) killEnemy(castle, effects, j);
        break;
      }
    }
  }

  // Update invading enemies (Demons, Arrow Demons, Black Orcs, Trolls!)
  for (let i = castle.orcs.length - 1; i >= 0; i--) {
    const o = castle.orcs[i];
    o.wobble += dt * 7;
    if (o.hitCd > 0) o.hitCd -= dt;
    if (o.sayTimer > 0) o.sayTimer = Math.max(0, o.sayTimer - dt);
    if (!o.sayTimer && Math.random() < (o.isDemon ? 0.012 : 0.004)) {
      o.sayText = enemyLines[Math.floor(Math.random() * enemyLines.length)];
      o.sayTimer = 1.5;
    }

    const stopX = o.isArrowDemon ? Math.min(w - 110, 520) : gateX + 14;
    if (o.x > stopX) {
      o.x -= o.speed * dt;
      o.y += Math.sin(o.wobble) * 16 * dt;
    } else if (!o.isArrowDemon && o.hitCd <= 0) {
      // Attack the castle wall AND nearby archers!
      o.hitCd = 0.9;
      const dmg = o.isDemon ? 10 : o.isTroll ? 6 : 3;
      castle.hp = Math.max(0, castle.hp - dmg);
      effects.shake = Math.min(12, effects.shake + 4);
      spawnBurst(effects, gateX, o.y, '#ef4444', 6);
      audio.playCrack(1);

      // Damage closest archer too so everyone's health bar matters!
      if (castle.archers.length > 0) {
        let nearIdx = 0;
        let nearD = Infinity;
        for (let k = 0; k < castle.archers.length; k++) {
          const d = Math.hypot(castle.archers[k].x - o.x, castle.archers[k].y - o.y);
          if (d < nearD) {
            nearD = d;
            nearIdx = k;
          }
        }
        const ar = castle.archers[nearIdx];
        if (!ar.hero) {
          ar.hp -= dmg * 2.5;
          if (ar.hp <= 0) {
            spawnBurst(effects, ar.x, ar.y, '#f87171', 12);
            castle.archers.splice(nearIdx, 1);
          }
        }
      }

      if (castle.hp <= 0 || castle.archers.length === 0) {
        castle.gameOver = true;
        spawnExplosion(effects, gateX, h * 0.5, '#ef4444');
        audio.playOut();
      }
    }

    // Arrow Demons shoot fiery red arrows right at the castle archers!
    if (o.isArrowDemon && castle.archers.length > 0) {
      o.shootCd = (o.shootCd ?? 1.5) - dt;
      if (o.shootCd <= 0) {
        o.shootCd = 1.6 + Math.random() * 0.8;
        const target = castle.archers[Math.floor(Math.random() * castle.archers.length)];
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

  // Update incoming crimson demon fire-arrows!
  for (let i = castle.enemyArrows.length - 1; i >= 0; i--) {
    const a = castle.enemyArrows[i];
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.x < -30 || a.x > w + 30 || a.y < -30 || a.y > h + 30) {
      castle.enemyArrows.splice(i, 1);
      continue;
    }
    for (let j = castle.archers.length - 1; j >= 0; j--) {
      const ar = castle.archers[j];
      if (Math.hypot(a.x - ar.x, a.y - ar.y) < 18) {
        if (!ar.hero) ar.hp -= 15;
        spawnBurst(effects, a.x, a.y, '#ef4444', 6);
        castle.enemyArrows.splice(i, 1);
        if (!ar.hero && ar.hp <= 0) {
          spawnBurst(effects, ar.x, ar.y, '#f87171', 12);
          castle.archers.splice(j, 1);
          if (castle.archers.length === 0) castle.gameOver = true;
        }
        break;
      }
    }
  }
}

export function renderCastle(ctx, width, height, box, castle, effects) {
  const gateX = 148;

  // 1. Meadow battlefield
  const bg = ctx.createLinearGradient(0, 0, width, 0);
  bg.addColorStop(0, '#1e3a2f');
  bg.addColorStop(0.55, '#1f4d36');
  bg.addColorStop(1, '#1a2d24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Dirt road
  ctx.fillStyle = 'rgba(120, 88, 52, 0.42)';
  ctx.fillRect(gateX - 10, height * 0.38, width, height * 0.24);

  // 2. Stone Castle Fortress
  drawCastleFortress(ctx, gateX, height, castle.hp / castle.maxHp);

  // 3. Flying arrows (golden friendly + crimson demon)
  ctx.save();
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const a of castle.arrows) {
    ctx.save();
    ctx.strokeStyle = a.hero ? '#fde047' : '#fef9c3';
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

  // 4. All defending Archers (with visible health bars!)
  for (const ar of castle.archers) {
    drawArcher(ctx, ar);
  }

  // 5. All invading enemies (with visible health bars!)
  for (const o of castle.orcs) {
    drawOrc(ctx, o);
  }

  // 6. Particles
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

  // 7. Clean Top HUD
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
  ctx.fillStyle = '#6ee7b7';
  ctx.fillText(`ARCHERS ${castle.archers.length}`, width * 0.5 + 65, 32);
  ctx.fillStyle = '#93c5fd';
  ctx.fillText(`KILLS ${castle.kills}`, width * 0.5 + 165, 32);

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.fillText('Tap castle to add archers · Tap enemies to zap! · Heroes: WASD & ARROWS', width * 0.5, 68);
  ctx.restore();

  // Pop texts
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

  // Castle Wall HP bar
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

function drawArcher(ctx, ar) {
  ctx.save();
  ctx.translate(ar.x, ar.y);

  if (ar.hero) {
    ctx.strokeStyle = ar.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tunic
  ctx.fillStyle = ar.color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-8, -7, 16, 16, 5);
  ctx.fill();
  ctx.stroke();

  // Hooded head
  ctx.fillStyle = '#f5c6a5';
  ctx.beginPath();
  ctx.arc(0, -10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ar.hero ? ar.color : '#047857';
  ctx.beginPath();
  ctx.arc(0, -12, 7.2, Math.PI, 0);
  ctx.fill();

  // Bow
  ctx.strokeStyle = ar.hero ? '#fde047' : '#fef08a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(9, 0, 11, -1.05, 1.05);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(14, -9.5);
  ctx.lineTo(ar.pull > 0.1 ? 6 : 12, 0);
  ctx.lineTo(14, 9.5);
  ctx.stroke();

  // Visible health bar on every archer!
  drawHealthBar(ctx, 0, -24, 24, ar.hp / ar.maxHp, ar.hero ? '#38bdf8' : '#4ade80');

  if (ar.sayTimer > 0 && ar.sayText) {
    drawMiniBubble(ctx, 0, -44, ar.sayText, '#ffffff', '#0f172a');
  }

  ctx.restore();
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

function drawOrc(ctx, o) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.size, o.size);

  ctx.fillStyle = o.isPink ? '#ff4fa3' : o.isDemon ? '#450a0a' : o.isArrowDemon ? '#7f1d1d' : o.isTroll ? '#5b21b6' : o.isBlack ? '#0f172a' : '#22c55e';
  ctx.strokeStyle = o.isPink ? '#ffd1e8' : o.isDemon ? '#f97316' : o.isArrowDemon ? '#ef4444' : o.isTroll ? '#1e1b4b' : o.isBlack ? '#ef4444' : '#052e16';
  ctx.lineWidth = o.isDemon || o.isPink ? 2.8 : 2;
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
    ctx.moveTo(-7, -18);
    ctx.quadraticCurveTo(-15, -28, -8, -32);
    ctx.moveTo(7, -18);
    ctx.quadraticCurveTo(15, -28, 8, -32);
    ctx.stroke();
  }

  // Eyes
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
    ctx.moveTo(-12, 2);
    ctx.lineTo(-20, -12);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(-20, -12, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Visible health bar on every enemy!
  drawHealthBar(ctx, 0, -28, 24, o.hp / o.maxHp, o.isDemon ? '#f97316' : '#ef4444');

  if (o.sayTimer > 0 && o.sayText) {
    drawMiniBubble(ctx, 0, -46, o.sayText, '#1e1b4b', o.isDemon ? '#fb923c' : '#fca5a5');
  }

  ctx.restore();
}
