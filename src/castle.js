import { audio } from './audio.js';
import { spawnBurst, spawnExplosion } from './effects.js';

/**
 * Epic Castle Defense vs. Orcs!
 * - Grand stone castle with glowing towers & fluttering banners on the left.
 * - Brave Knight defenders (Hero 1 on Arrows, Hero 2 on WASD, plus tower archers!).
 * - Click/tap anywhere on the grass to drop in extra soldiers OR blast orcs!
 * - Waves of angry green orcs marching from the forest edge on the right.
 */
export function createCastleState(box) {
  const castle = {
    rect: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight },
    hp: 100,
    maxHp: 100,
    wave: 1,
    kills: 0,
    orcs: [],
    soldiers: [],
    arrows: [],
    popTexts: [],
    keys: new Set(),
    spawnTimer: 0.4,
    archerTimer: 0,
    reinforceTimer: 0.3,
    chargeTimer: 2.0,
    gameOver: false,
  };
  resetCastle(castle);
  return castle;
}

export function resetCastle(castle) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  castle.rect = { x: 0, y: 0, w, h };
  castle.hp = 100;
  castle.maxHp = 100;
  castle.heroLives = 3;
  castle.wave = 1;
  castle.kills = 0;
  castle.orcs = [];
  castle.arrows = [];
  castle.popTexts = [];
  castle.spawnTimer = 0.5;
  castle.archerTimer = 0.6;
  castle.gameOver = false;

  // Two brave hero knights on warhorses + THE MASSIVE TITAN PALADIN + royal cavalry army!
  castle.soldiers = [
    { id: 'titan', hero: true, titan: true, charging: true, mounted: false, x: 320, y: h * 0.5, vx: 0, vy: 0, color: '#fde047', slash: 0, cd: 0, hp: 9999 },
    { id: 'hero1', hero: true, mounted: true, ctrl: 'arrows', x: 310, y: h * 0.40, vx: 0, vy: 0, color: '#38bdf8', slash: 0, cd: 0, hp: 999 },
    { id: 'hero2', hero: true, mounted: true, ctrl: 'wasd', x: 310, y: h * 0.60, vx: 0, vy: 0, color: '#fbbf24', slash: 0, cd: 0, hp: 999 },
  ];
  castle.enemyArrows = [];

  // Line up 3 crisp columns of soldiers & horses defending the castle gate!
  const rows = 14;
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < rows; row++) {
      const y = 72 + (row / (rows - 1)) * Math.max(180, h - 144);
      const x = 185 + col * 40;
      castle.soldiers.push({
        id: `form_${col}_${row}`,
        hero: false,
        mounted: col === 2 || row % 3 === 0, // Cavalry line right at the front!
        x,
        y,
        vx: 0,
        vy: 0,
        color: col === 2 ? '#3b82f6' : '#60a5fa',
        slash: 0,
        cd: 0,
        hp: 40,
      });
    }
  }

  // Pack 14 hooded archers all along the stone castle wall & towers!
  castle.archers = [];
  const archerCount = 14;
  for (let i = 0; i < archerCount; i++) {
    castle.archers.push({
      x: i % 3 === 0 ? 92 : 120, // Two staggered rows for tower depth!
      y: 62 + (i / (archerCount - 1)) * Math.max(180, h - 124),
      timer: 0.1 + i * 0.08,
      pull: 0,
    });
  }

  // Start with a 10-orc wave, extra trolls, AND THE COLOSSAL DEMON TROLL BOSS!
  for (let i = 0; i < 6; i++) {
    spawnOrc(castle, w - 20 - i * 38, 'orc');
  }
  spawnOrc(castle, w - 40, 'troll');
  spawnOrc(castle, w - 100, 'troll');
  spawnOrc(castle, w - 160, 'black');
  spawnOrc(castle, w - 20, 'demon');
  spawnOrc(castle, w - 60, 'arrowdemon');
  spawnOrc(castle, w - 120, 'arrowdemon');
}

export function resizeCastle(castle) {
  castle.rect = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
}

function spawnOrc(castle, startX = null, forceType = null) {
  const { w, h } = castle.rect;
  const x = startX ?? (w + 18 + Math.random() * 50);
  const y = 78 + Math.random() * Math.max(120, h - 156);
  const roll = Math.random();
  const kind = forceType || (roll < 0.05 ? 'demon' : roll < 0.22 ? 'arrowdemon' : roll < 0.56 ? 'troll' : roll < 0.80 ? 'black' : 'orc');
  const isDemon = kind === 'demon';
  const isArrowDemon = kind === 'arrowdemon';
  const isTroll = kind === 'troll';
  const isBlack = kind === 'black';
  const isBoss = kind === 'boss';
  castle.orcs.push({
    x,
    y: isDemon ? h * 0.5 : y,
    vx: 0,
    vy: 0,
    hp: isDemon ? 2500 : isArrowDemon ? 36 + castle.wave * 6 : isTroll ? 130 + castle.wave * 20 : isBlack ? 42 + castle.wave * 8 : isBoss ? 55 + castle.wave * 10 : 20 + castle.wave * 4,
    maxHp: isDemon ? 2500 : isArrowDemon ? 36 + castle.wave * 6 : isTroll ? 130 + castle.wave * 20 : isBlack ? 42 + castle.wave * 8 : isBoss ? 55 + castle.wave * 10 : 20 + castle.wave * 4,
    speed: isDemon ? 22 : isArrowDemon ? 50 : isTroll ? 38 : isBlack ? 82 + Math.random() * 20 : isBoss ? 48 : 68 + Math.random() * 28 + Math.min(30, castle.wave * 4),
    size: isDemon ? 3.8 : isArrowDemon ? 1.15 : isTroll ? 2.2 : isBlack ? 1.25 : isBoss ? 1.48 : 1.0,
    wobble: Math.random() * Math.PI * 2,
    hitCd: 0,
    shootCd: 1.0 + Math.random() * 1.2,
    isBoss,
    isTroll,
    isBlack,
    isDemon,
    isArrowDemon,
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

    // If clicking right on an orc, blast it with a hero lightning strike!
    let hitOrc = false;
    for (let i = castle.orcs.length - 1; i >= 0; i--) {
      const o = castle.orcs[i];
      if (Math.hypot(x - o.x, y - o.y) <= 34 * o.size) {
        o.hp -= 28;
        o.x += 22;
        hitOrc = true;
        spawnBurst(state.effects, o.x, o.y, '#fde047', 12);
        audio.playShockwave();
        if (o.hp <= 0) {
          killOrc(castle, state.effects, i);
        }
        break;
      }
    }

    // Otherwise spawn a brave new castle soldier right where you tapped! (capped for 60 FPS)
    if (!hitOrc && x > 150 && castle.soldiers.length < 28) {
      castle.soldiers.push({
        id: 's' + Math.random(),
        hero: false,
        x,
        y: Math.max(66, Math.min(castle.rect.h - 40, y)),
        vx: 0,
        vy: 0,
        color: '#60a5fa',
        slash: 0.4,
        cd: 0,
        hp: 40,
      });
      spawnBurst(state.effects, x, y, '#93c5fd', 10);
      audio.playBounce(500, (x - castle.rect.w * 0.5) / (castle.rect.w * 0.5), 'top');
    }
  }

  canvas.addEventListener('pointerdown', onDown);
}

function killOrc(castle, effects, index, killer = null) {
  const o = castle.orcs[index];
  castle.orcs.splice(index, 1);
  castle.kills += 1;
  if (o.isTroll || o.isBoss) {
    spawnExplosion(effects, o.x, o.y, o.isTroll ? '#a855f7' : '#4ade80');
    audio.playOut();
  } else {
    spawnBurst(effects, o.x, o.y, '#4ade80', 16);
    audio.playCrack(1);
  }

  // Every kill MULTIPLIES the soldier into 2 brave defenders! (Safe cap at 100!)
  if (killer && castle.soldiers.length < 100) {
    castle.soldiers.push({
      id: 'm' + Math.random(),
      hero: false,
      x: killer.x + (Math.random() - 0.5) * 26,
      y: Math.max(66, Math.min(castle.rect.h - 32, killer.y + (Math.random() - 0.5) * 28)),
      vx: 0,
      vy: 0,
      color: killer.hero ? killer.color : '#60a5fa',
      slash: 0.5,
      cd: 0.15,
      hp: 40,
    });
    spawnBurst(effects, killer.x, killer.y, '#93c5fd', 8);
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
      duration: 1.5,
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

  // Spawn HUGE waves of 10 orcs/black-orcs/trolls at a time!
  castle.spawnTimer -= dt;
  if (castle.spawnTimer <= 0 && castle.orcs.length < 75) {
    const batch = Math.min(10, 75 - castle.orcs.length);
    for (let k = 0; k < batch; k++) {
      spawnOrc(castle, w + 16 + k * 28);
    }
    castle.spawnTimer = Math.max(2.2, 3.6 - castle.wave * 0.15);
  }

  // Send fast cavalry & golden knight reinforcements lining up neatly in front!
  castle.reinforceTimer = (castle.reinforceTimer ?? 0.3) - dt;
  if (castle.reinforceTimer <= 0 && castle.soldiers.length < 100) {
    castle.reinforceTimer = 0.35;
    const slot = castle.soldiers.length;
    const col = slot % 4;
    const row = Math.floor(slot / 4) % 14;
    const targetX = 185 + col * 32;
    const targetY = 72 + (row / 13) * Math.max(180, h - 144);
    castle.soldiers.push({
      id: 'r' + Math.random(),
      hero: false,
      mounted: col === 3 || row % 3 === 0,
      x: targetX,
      y: targetY,
      homeX: targetX,
      vx: 0,
      vy: 0,
      color: '#fbbf24',
      slash: 0,
      cd: 0,
      hp: 40,
    });
  }

  // Castle wall archers fire coordinated glowing arrow volleys!
  if (castle.archers && castle.orcs.length > 0) {
    for (const ar of castle.archers) {
      if (ar.pull > 0) ar.pull = Math.max(0, ar.pull - dt * 3);
      ar.timer -= dt;
      if (ar.timer <= 0) {
        ar.timer = Math.max(0.65, 1.25 - castle.wave * 0.06) + Math.random() * 0.25;
        ar.pull = 1;
        // Aim at nearest orc in their lane or closest overall
        let target = castle.orcs[0];
        let bestScore = Infinity;
        for (const o of castle.orcs) {
          const score = Math.abs(o.y - ar.y) * 0.6 + o.x * 0.4;
          if (score < bestScore) {
            bestScore = score;
            target = o;
          }
        }
        const dx = target.x - ar.x;
        const dy = target.y - ar.y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = 650;
        castle.arrows.push({
          x: ar.x + 12,
          y: ar.y,
          vx: (dx / d) * spd,
          vy: (dy / d) * spd,
          angle: Math.atan2(dy, dx),
        });
      }
    }
  }

  // Update arrows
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
      if (Math.hypot(a.x - o.x, a.y - o.y) < 22 * o.size) {
        o.hp -= 12;
        spawnBurst(effects, a.x, a.y, '#fef08a', 6);
        castle.arrows.splice(i, 1);
        if (o.hp <= 0) killOrc(castle, effects, j);
        break;
      }
    }
  }

  // ALL-OUT GOLDEN ARMY CHARGE! Every knight charges straight at the horde!
  for (let i = 0; i < castle.soldiers.length; i++) {
    const unit = castle.soldiers[i];
    if (!unit.ctrl) unit.charging = true;
  }

  // Update defending soldiers & 2 controllable Hero Knights
  for (let i = castle.soldiers.length - 1; i >= 0; i--) {
    const s = castle.soldiers[i];
    if (s.slash > 0) s.slash = Math.max(0, s.slash - dt * 3);
    if (s.cd > 0) s.cd -= dt;

    let tx = 0;
    let ty = 0;
    const moveSpd = s.hero ? 290 : 128;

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
    } else if (s.charging && castle.orcs.length > 0) {
      // 10-knight charge squad rushes straight at the nearest orc or troll!
      let nearest = null;
      let best = Infinity;
      for (const o of castle.orcs) {
        const d = Math.hypot(o.x - s.x, o.y - s.y);
        if (d < best) {
          best = d;
          nearest = o;
        }
      }
      if (nearest && best > 24) {
        tx = nearest.x - s.x;
        ty = nearest.y - s.y;
      }
    } else {
      // STRICTLY hold position right next to the castle towers — never advance!
      const homeX = s.homeX ?? Math.min(255, s.x);
      s.homeX = homeX;
      if (Math.abs(s.x - homeX) > 4) {
        tx = homeX - s.x;
      }
    }

    const len = Math.hypot(tx, ty);
    if (len > 0.01) {
      s.x += (tx / len) * moveSpd * dt;
      s.y += (ty / len) * moveSpd * dt;
    }
    s.x = Math.max(gateX + 12, Math.min(w - 22, s.x));
    s.y = Math.max(58, Math.min(h - 28, s.y));

    // Sword slash any nearby enemy — Heroes & the Titan Paladin hit super hard!
    if (s.cd <= 0) {
      for (let j = castle.orcs.length - 1; j >= 0; j--) {
        const o = castle.orcs[j];
        const reach = s.titan ? 105 : s.hero ? 58 : 34;
        if (Math.hypot(o.x - s.x, o.y - s.y) <= reach * Math.min(2.2, o.size)) {
          s.cd = s.titan ? 0.25 : s.hero ? 0.18 : 0.48;
          s.slash = 1;
          const dmg = o.isDemon ? (s.titan ? 160 : s.hero ? 95 : 14) : (s.hero || s.titan ? 9999 : 14);
          o.hp -= dmg;
          o.x += o.isDemon ? 4 : 18;
          spawnBurst(effects, (s.x + o.x) * 0.5, (s.y + o.y) * 0.5, o.isDemon ? '#f97316' : s.hero ? '#fef08a' : '#93c5fd', s.hero ? 12 : 6);
          if (o.hp <= 0) killOrc(castle, effects, j, s);
          break;
        }
      }
    }
  }

  // Update marching green orcs!
  for (let i = castle.orcs.length - 1; i >= 0; i--) {
    const o = castle.orcs[i];
    o.wobble += dt * 7;
    if (o.hitCd > 0) o.hitCd -= dt;

    if (o.x > (o.isArrowDemon ? Math.min(w - 90, 560) : gateX + 16)) {
      o.x -= o.speed * dt;
      o.y += Math.sin(o.wobble) * 18 * dt;
    } else if (!o.isArrowDemon && o.hitCd <= 0) {
      // Attack the castle wall!
      o.hitCd = 0.85;
      const dmg = o.isBoss ? 8 : 4;
      castle.hp = Math.max(0, castle.hp - dmg);
      effects.shake = Math.min(12, effects.shake + 5);
      spawnBurst(effects, gateX, o.y, '#ef4444', 8);
      audio.playCrack(1);
      if (castle.hp <= 0) {
        castle.gameOver = true;
        spawnExplosion(effects, gateX, h * 0.5, '#ef4444');
        audio.playOut();
      }
    }

    // Arrow Demons fire glowing red fire-arrows at your golden knights!
    if (o.isArrowDemon && castle.soldiers.length > 0) {
      o.shootCd = (o.shootCd ?? 1.5) - dt;
      if (o.shootCd <= 0) {
        o.shootCd = 1.65 + Math.random() * 0.7;
        const target = castle.soldiers[Math.floor(Math.random() * castle.soldiers.length)];
        const dx = target.x - o.x;
        const dy = target.y - o.y;
        const d = Math.hypot(dx, dy) || 1;
        if (!castle.enemyArrows) castle.enemyArrows = [];
        castle.enemyArrows.push({
          x: o.x - 10,
          y: o.y,
          vx: (dx / d) * 440,
          vy: (dy / d) * 440,
          angle: Math.atan2(dy, dx),
        });
      }
    }
  }

  // Update incoming Demon fire-arrows!
  if (castle.enemyArrows) {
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
          spawnBurst(effects, a.x, a.y, '#ef4444', 6);
          castle.enemyArrows.splice(i, 1);
          if (s.hp <= 0) castle.soldiers.splice(j, 1);
          break;
        }
      }
    }
  }
}

export function renderCastle(ctx, width, height, box, castle, effects) {
  const gateX = 148;

  // 1. Rolling medieval meadow battlefield
  const bg = ctx.createLinearGradient(0, 0, width, 0);
  bg.addColorStop(0, '#1e3a2f');
  bg.addColorStop(0.55, '#1f4d36');
  bg.addColorStop(1, '#1a2d24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Dirt road leading right up to the castle gate!
  ctx.fillStyle = 'rgba(120, 88, 52, 0.42)';
  ctx.fillRect(gateX - 10, height * 0.38, width, height * 0.24);

  // Subtle grass stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let x = 160; x < width; x += 96) {
    ctx.fillRect(x, 0, 48, height);
  }

  // 2. Grand Stone Castle on the left!
  drawCastleFortress(ctx, gateX, height, castle.hp / castle.maxHp);

  // 2b. Line of 8 archers standing in formation on the castle wall!
  if (castle.archers) {
    for (const ar of castle.archers) {
      drawArcher(ctx, ar);
    }
  }

  // 3. Flying arrows (golden knight arrows + crimson demon fire-arrows!)
  ctx.save();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const a of castle.arrows) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();
  }
  if (castle.enemyArrows) {
    ctx.strokeStyle = '#ff4d4d';
    ctx.lineWidth = 3.2;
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
  }
  ctx.restore();

  // 4. Soldiers & Hero Knights
  for (const s of castle.soldiers) {
    drawKnight(ctx, s);
  }

  // 5. Marching Green Orcs
  for (const o of castle.orcs) {
    drawOrc(ctx, o);
  }

  // 6. Sparks & explosion particles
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
  ctx.roundRect(width * 0.5 - 200, 10, 400, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '800 17px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.fillText(`WAVE ${castle.wave}`, width * 0.5 - 135, 32);
  ctx.fillStyle = castle.hp > 35 ? '#4ade80' : '#f87171';
  ctx.fillText(`HP ${castle.hp}`, width * 0.5 - 35, 32);
  ctx.fillStyle = '#fb7185';
  ctx.fillText('♥'.repeat(castle.heroLives ?? 3), width * 0.5 + 48, 32);
  ctx.fillStyle = '#93c5fd';
  ctx.fillText(`ORCS ${castle.kills}`, width * 0.5 + 135, 32);

  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.fillText('Tap to spawn knights or zap orcs!  Heroes: WASD & ARROWS', width * 0.5, 68);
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
    ctx.fillText(`Press R to defend again!  (${castle.kills} orcs defeated)`, width * 0.5, height * 0.54);
    ctx.restore();
  }
}

function drawCastleFortress(ctx, gateX, height, hpRatio) {
  ctx.save();
  // Main stone wall
  const stone = ctx.createLinearGradient(0, 0, gateX, 0);
  stone.addColorStop(0, '#334155');
  stone.addColorStop(1, '#64748b');
  ctx.fillStyle = stone;
  ctx.fillRect(0, 0, gateX, height);

  // Stone battlements along the right edge
  ctx.fillStyle = '#94a3b8';
  for (let y = 10; y < height - 20; y += 38) {
    ctx.fillRect(gateX - 10, y, 16, 22);
  }

  // Arched wooden gate
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(gateX - 42, height * 0.41, 42, height * 0.18, 10);
  ctx.fill();
  ctx.stroke();

  // Top & Bottom Towers with blue flags
  for (const ty of [height * 0.22, height * 0.72]) {
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gateX - 38, ty, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluttering blue banner
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(gateX - 38, ty - 2);
    ctx.lineTo(gateX - 38, ty - 22);
    ctx.lineTo(gateX - 12, ty - 14);
    ctx.closePath();
    ctx.fill();
  }

  // Castle HP bar along the wall edge
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(14, 16, 12, height - 32);
  ctx.fillStyle = hpRatio > 0.35 ? '#4ade80' : '#ef4444';
  const fillH = Math.max(0, (height - 32) * hpRatio);
  ctx.fillRect(14, 16 + (height - 32 - fillH), 12, fillH);

  ctx.restore();
}

function drawArcher(ctx, ar) {
  ctx.save();
  ctx.translate(ar.x, ar.y);

  // Green ranger cloak & tunic
  ctx.fillStyle = '#059669';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-8, -7, 16, 16, 5);
  ctx.fill();
  ctx.stroke();

  // Hooded head
  ctx.fillStyle = '#f5c6a5';
  ctx.beginPath();
  ctx.arc(0, -10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.beginPath();
  ctx.arc(0, -12, 7.2, Math.PI, 0);
  ctx.fill();

  // Curved wooden bow
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(9, 0, 11, -1.05, 1.05);
  ctx.stroke();

  // Bowstring pulled back when firing!
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(14, -9.5);
  ctx.lineTo(ar.pull > 0.1 ? 6 : 12, 0);
  ctx.lineTo(14, 9.5);
  ctx.stroke();

  ctx.restore();
}

function drawKnight(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  const scale = s.titan ? 3.4 : s.hero ? 1.25 : 0.95;
  ctx.scale(scale, scale);

  if (s.hero) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, s.mounted ? 4 : 0, s.mounted ? 24 : 19, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Charging armored warhorse underneath mounted knights!
  if (s.mounted) {
    ctx.save();
    ctx.translate(0, 10);
    // Galloping horse legs
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 5);
    ctx.lineTo(-14, 15);
    ctx.moveTo(-4, 5);
    ctx.lineTo(-2, 15);
    ctx.moveTo(6, 5);
    ctx.lineTo(9, 15);
    ctx.moveTo(12, 5);
    ctx.lineTo(15, 14);
    ctx.stroke();

    // Flowing tail
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-17, -2);
    ctx.quadraticCurveTo(-24, 2, -22, 10);
    ctx.stroke();

    // Horse body
    ctx.fillStyle = s.hero ? '#92400e' : '#a16207';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-17, -6, 33, 14, 6);
    ctx.fill();
    ctx.stroke();

    // Horse neck & head
    ctx.beginPath();
    ctx.roundRect(10, -16, 10, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(20, -13, 6, 4.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden saddle blanket
    ctx.fillStyle = s.color;
    ctx.fillRect(-7, -7, 14, 8);
    ctx.restore();
  }

  // Lift knight up onto the saddle when mounted!
  if (s.mounted) ctx.translate(-1, -7);

  // Sword slash arc!
  if (s.slash > 0.1) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(6, 0, 22, -0.9, 0.9);
    ctx.stroke();
  }

  // Big gleaming broadsword!
  ctx.save();
  ctx.translate(12, -4);
  ctx.rotate(s.slash > 0.1 ? 0.55 : -0.25);
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-2, -20, 4.5, 20);
  ctx.strokeRect(-2, -20, 4.5, 20);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-6, -2, 12.5, 3.5);
  ctx.restore();

  // Shining golden royal armor torso!
  const armorGrad = ctx.createLinearGradient(-10, -8, 10, 10);
  armorGrad.addColorStop(0, '#fef08a');
  armorGrad.addColorStop(0.5, s.hero ? s.color : '#f59e0b');
  armorGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = armorGrad;
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-10, -8, 20, 18, 6);
  ctx.fill();
  ctx.stroke();

  // Bold golden crest shield on left arm!
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-17, -6);
  ctx.lineTo(-5, -6);
  ctx.lineTo(-5, 6);
  ctx.lineTo(-11, 13);
  ctx.lineTo(-17, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gleaming golden helmet with dark visor!
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(1, -12, 7, 3.5);

  ctx.restore();
}

function drawOrc(ctx, o) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.size, o.size);

  // Muscular green orc, menacing black orc, giant purple troll, OR COLOSSAL DEMON TROLL!
  ctx.fillStyle = o.isDemon ? '#450a0a' : o.isTroll ? '#5b21b6' : o.isBlack ? '#0f172a' : o.isBoss ? '#15803d' : '#22c55e';
  ctx.strokeStyle = o.isDemon ? '#f97316' : o.isTroll ? '#1e1b4b' : o.isBlack ? '#ef4444' : '#052e16';
  ctx.lineWidth = o.isDemon ? 2.8 : o.isBlack ? 2.4 : 2;
  ctx.beginPath();
  ctx.roundRect(-13, -10, 26, 22, 8);
  ctx.fill();
  ctx.stroke();

  // Head + angry eyes + tusks
  ctx.fillStyle = o.isDemon ? '#7f1d1d' : o.isTroll ? '#7c3aed' : o.isBlack ? '#1e293b' : o.isBoss ? '#166534' : '#4ade80';
  ctx.beginPath();
  ctx.arc(0, -12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fiery curved Demon Troll or Arrow Demon horns!
  if (o.isDemon || o.isArrowDemon) {
    ctx.strokeStyle = o.isArrowDemon ? '#f87171' : '#fb923c';
    ctx.lineWidth = o.isArrowDemon ? 2.2 : 3;
    ctx.beginPath();
    ctx.moveTo(-7, -18);
    ctx.quadraticCurveTo(-15, -28, -8, -32);
    ctx.moveTo(7, -18);
    ctx.quadraticCurveTo(15, -28, 8, -32);
    ctx.stroke();
  }

  // Crimson demon bow for Arrow Demons!
  if (o.isArrowDemon) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-12, 0, 12, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
  }

  // Angry red eyes
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(-4, -13, 2.2, 0, Math.PI * 2);
  ctx.arc(2, -13, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Little tusks
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(-4, -9);
  ctx.lineTo(-2, -6);
  ctx.fill();

  // Battle axe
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

  // Mini HP bar
  const ratio = Math.max(0, o.hp / o.maxHp);
  if (ratio < 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-12, -28, 24, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-12, -28, 24 * ratio, 4);
  }

  ctx.restore();
}
