import { audio } from '../../shared/audio.js';
import { spawnBurst } from '../../shared/effects.js';

/**
 * LEGO-style Castle Build & Battle!
 * - Build a gray castle with studded LEGO bricks (click/drag).
 * - Spawn Good Knights and Green Orcs right onto your creation and watch them battle!
 * - Right-click or use Break tool to remove bricks.
 */
const TILE = 46;

export const LEGO_PALETTE = [
  { id: 'gray', name: 'Gray', color: '#94a3b8', top: '#cbd5e1', dark: '#475569' },
  { id: 'darkgray', name: 'Stone', color: '#64748b', top: '#94a3b8', dark: '#334155' },
  { id: 'wood', name: 'Wood', color: '#b45309', top: '#d97706', dark: '#78350f' },
  { id: 'gold', name: 'Gold', color: '#eab308', top: '#fef08a', dark: '#854d0e' },
  { id: 'green', name: 'Grass', color: '#16a34a', top: '#4ade80', dark: '#14532d' },
  { id: 'pink', name: 'Pink', color: '#ff4fa3', top: '#ff99cc', dark: '#9e1359' },
  { id: 'throne', name: 'Throne', color: '#eab308', top: '#fef08a', dark: '#854d0e', throne: true },
  { id: 'knight', name: '+Knight', color: '#38bdf8', top: '#bae6fd', dark: '#0369a1', spawn: 'knight' },
  { id: 'archer', name: '+Archer', color: '#10b981', top: '#6ee7b7', dark: '#064e3b', spawn: 'archer' },
  { id: 'catapult', name: '+Pult', color: '#d97706', top: '#fde68a', dark: '#78350f', spawn: 'catapult' },
  { id: 'orc', name: '+Orc', color: '#22c55e', top: '#86efac', dark: '#14532d', spawn: 'orc' },
  { id: 'badknight', name: '+DarkKt', color: '#dc2626', top: '#f87171', dark: '#450a0a', spawn: 'badknight' },
  { id: 'troll', name: '+Troll', color: '#7c3aed', top: '#c4b5fd', dark: '#3b0764', spawn: 'troll' },
  { id: 'knightking', name: '+KKing', color: '#2563eb', top: '#facc15', dark: '#1e3a8a', spawn: 'knightking' },
  { id: 'orcking', name: '+OrcKing', color: '#166534', top: '#facc15', dark: '#052e16', spawn: 'orcking' },
  { id: 'trap', name: 'Trap', color: '#64748b', top: '#fde047', dark: '#1e293b', trap: true },
  { id: 'jail', name: 'Jail', color: '#475569', top: '#94a3b8', dark: '#0f172a', jail: true },
  { id: 'key', name: 'Key', color: '#eab308', top: '#fef08a', dark: '#854d0e', key: true },
  { id: 'erase', name: 'Break', color: '#1e293b', top: '#f87171', dark: '#0f172a', erase: true },
];

export function createLegoState() {
  const s = {
    blocks: new Map(),
    units: [],
    projectiles: [],
    traps: [],
    keys: new Set(),
    selected: 0,
    drawing: false,
    erasing: false,
    hover: null,
    groundRow: 0,
    waveTimer: 10,
  };
  resetLego(s);
  return s;
}

export function resetLego(s) {
  s.blocks.clear();
  s.units = [];
  s.projectiles = [];
  s.traps = [];
  s.jails = [];
  s.waveTimer = 0.2;
  const cols = Math.ceil(window.innerWidth / TILE);
  const rows = Math.ceil(window.innerHeight / TILE);
  s.groundRow = Math.max(10, rows - 3);
  const g = s.groundRow;
  const mid = Math.floor(cols * 0.42);

  // Green LEGO baseplate!
  for (let c = 0; c <= cols; c++) {
    s.blocks.set(`${c},${g}`, 'green');
    for (let r = g + 1; r <= rows + 1; r++) {
      s.blocks.set(`${c},${r}`, 'darkgray');
    }
  }

  // Starter GRAY LEGO CASTLE with twin towers & battlements!
  for (let c = mid - 5; c <= mid + 5; c++) {
    for (let r = g - 4; r <= g - 1; r++) {
      s.blocks.set(`${c},${r}`, 'gray');
    }
  }
  // Open gate
  for (let c = mid - 1; c <= mid + 1; c++) {
    for (let r = g - 2; r <= g - 1; r++) {
      s.blocks.delete(`${c},${r}`);
    }
  }
  for (const side of [-1, 1]) {
    const tc = mid + side * 5;
    for (let r = g - 8; r <= g - 1; r++) {
      s.blocks.set(`${tc},${r}`, 'darkgray');
      s.blocks.set(`${tc + side},${r}`, 'gray');
    }
    s.blocks.set(`${tc},${g - 9}`, 'gold');
  }
  for (let c = mid - 4; c <= mid + 4; c += 2) {
    s.blocks.set(`${c},${g - 5}`, 'darkgray');
  }

  // Starter Good LEGO Knights + Royal King on his throne + Green LEGO Orcs & 2 Trolls!
  const groundY = g * TILE;
  // Build a BIG 4-block-tall strictly gray/gold Royal Throne inside the castle!
  for (let r = g - 4; r <= g - 1; r++) {
    s.blocks.set(`${mid},${r}`, 'gold');
  }
  s.blocks.set(`${mid - 1},${g - 1}`, 'darkgray');
  s.blocks.set(`${mid + 1},${g - 1}`, 'darkgray');
  s.blocks.set(`${mid},${g - 2}`, 'throne');

  // EPIC BATTLE: 200 Orcs + Orc King vs 100 Knights + Crowned King + 15 Good Trolls + 6 Archers!
  s.units = [];
  s.armyVersion = 2;
  const orcThroneCol = Math.min(cols - 3, mid + 8);
  s.blocks.set(`${orcThroneCol},${g - 1}`, 'darkgray');
  s.blocks.set(`${orcThroneCol},${g - 2}`, 'throne');
  // Pure epic AI battle! (Controllable Knight Kings removed from starter spawn!)
  const leadOK = makeUnit('orcking', orcThroneCol * TILE + TILE * 0.5, (g - 2) * TILE - 22);
  leadOK.isLeadKing = true;
  s.units.push(leadOK);
  for (let i = 0; i < 9; i++) {
    const colOff = i % 5;
    const rowOff = Math.floor(i / 5);
    s.units.push(
      makeUnit(
        'orcking',
        Math.min((cols - 1.5) * TILE, (orcThroneCol - 1 + colOff * 1.05) * TILE),
        groundY - 22 - rowOff * 32
      )
    );
  }
  for (let i = 0; i < 200; i++) {
    const colOff = i % 20;
    const rowOff = Math.floor(i / 20);
    s.units.push(makeUnit('orc', (cols - 0.8 - colOff * 0.52) * TILE, groundY - 22 - rowOff * 18));
  }
  for (let i = 0; i < 10; i++) {
    s.units.push(makeUnit('goodorc', Math.max(2, mid - 4 + (i % 5) * 0.9) * TILE, groundY - 22 - Math.floor(i / 5) * 24));
  }
  // Royal Princess with golden tiara waiting inside the highest castle tower!
  s.units.push(makeUnit('princess', (mid - 5) * TILE + TILE * 0.5, (g - 9) * TILE - 22));
  // HUGE Good Knight rescue legion!
  for (let i = 0; i < 100; i++) {
    const colOff = i % 10;
    const rowOff = Math.floor(i / 10);
    s.units.push(makeUnit('knight', Math.max(1, 0.8 + colOff * 0.55) * TILE, groundY - 22 - rowOff * 18));
  }
  for (let i = 0; i < 15; i++) {
    s.units.push(makeUnit('goodtroll', (1.2 + (i % 5) * 0.9) * TILE, groundY - 14 - Math.floor(i / 5) * 24));
  }
  // HUGE WAVE OF GIANT TROLLS (10 good + 10 bad) so the browser stays super fast!
  for (let i = 0; i < 10; i++) {
    s.units.push(makeUnit('goodtroll', (0.8 + (i % 5) * 1.1) * TILE, groundY - 68 - Math.floor(i / 5) * 28));
    s.units.push(makeUnit('troll', (cols - 1.2 - (i % 5) * 1.1) * TILE, groundY - 68 - Math.floor(i / 5) * 28));
  }
}

function makeUnit(team, x, y) {
  const isPrincess = team === 'princess';
  const isGoodOrc = team === 'goodorc';
  const isGoodTroll = team === 'goodtroll';
  const isTroll = team === 'troll' || isGoodTroll;
  const isBadKnight = team === 'badknight';
  const isOrcKing = team === 'orcking';
  const isKnightKing = team === 'knightking';
  const isArcher = team === 'archer';
  const isCatapult = team === 'catapult';
  return {
    team: team === 'orc' || team === 'troll' || isBadKnight || isOrcKing ? 'orc' : 'knight',
    isPrincess,
    isGoodOrc,
    isTroll,
    isGoodTroll,
    isBadKnight,
    isOrcKing,
    isArcher,
    isCatapult,
    isKing: isOrcKing || isKnightKing,
    x,
    y,
    hp: isCatapult ? 120 : (isOrcKing || isKnightKing) ? 280 : isTroll ? 190 : isBadKnight ? 85 : 60,
    maxHp: isCatapult ? 120 : (isOrcKing || isKnightKing) ? 280 : isTroll ? 190 : isBadKnight ? 85 : 60,
    dir: team === 'troll' || isBadKnight || isOrcKing || team === 'orc' ? -1 : 1,
    cd: 0,
    slash: 0,
    hop: Math.random() * Math.PI * 2,
  };
}

export function resizeLego(s) {
  s.groundRow = Math.max(10, Math.ceil(window.innerHeight / TILE) - 3);
}

function getHotbarRect(width, height) {
  const slotW = 48;
  const gap = 4;
  const totalW = LEGO_PALETTE.length * slotW + (LEGO_PALETTE.length - 1) * gap + 18;
  return {
    x: width * 0.5 - totalW * 0.5,
    y: height - 68,
    w: totalW,
    h: 56,
    slotW,
    gap,
  };
}

export function setupLegoInput(canvas, state) {
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function applyAt(s, pt, forceErase = false) {
    const tool = LEGO_PALETTE[s.selected];
    const col = Math.floor(pt.x / TILE);
    const row = Math.floor(pt.y / TILE);
    const key = `${col},${row}`;

    if (tool.key && !forceErase) {
      // Golden Prison Key unlocks any Jail cell or dropped Trap cage!
      let unlocked = false;
      if (s.jails) {
        for (let ji = s.jails.length - 1; ji >= 0; ji--) {
          const j = s.jails[ji];
          if (pt.x >= j.x - 28 && pt.x <= j.x + j.w + 28 && pt.y >= j.y - 28 && pt.y <= j.y + j.h + 28) {
            s.jails.splice(ji, 1);
            for (const u of s.units) {
              if (u.trapped && u.x >= j.x - 18 && u.x <= j.x + j.w + 18 && u.y >= j.y - 26 && u.y <= j.y + j.h + 26) {
                u.trapped = false;
              }
            }
            spawnBurst(state.effects, j.x + j.w * 0.5, j.y + j.h * 0.5, '#fde047', 18);
            audio.playWinner();
            unlocked = true;
            break;
          }
        }
      }
      if (!unlocked && s.traps) {
        const gy = s.groundRow * TILE;
        for (let ti = s.traps.length - 1; ti >= 0; ti--) {
          const tr = s.traps[ti];
          if (Math.abs(pt.x - tr.x) < 42 && pt.y >= tr.cageY - 12 && pt.y <= gy + 16) {
            s.traps.splice(ti, 1);
            for (const u of s.units) {
              if (u.trapped && Math.abs(u.x - tr.x) < 42) u.trapped = false;
            }
            spawnBurst(state.effects, tr.x, gy - 28, '#fde047', 18);
            audio.playWinner();
            unlocked = true;
            break;
          }
        }
      }
      if (!unlocked) {
        spawnBurst(state.effects, pt.x, pt.y, '#fef08a', 6);
        audio.playBounce(760, 0, 'top');
      }
      return;
    }

    if (tool.jail && !forceErase) {
      if (!s.jails) s.jails = [];
      if (s.jails.length >= 16) s.jails.shift();
      const jw = 78;
      const jh = 74;
      const jx = pt.x - jw * 0.5;
      const jy = pt.y - jh * 0.55;
      s.jails.push({ x: jx, y: jy, w: jw, h: jh });
      let caught = 0;
      for (const u of s.units) {
        if (u.isKing && !u.isOrcKing) continue;
        if (u.x >= jx - 10 && u.x <= jx + jw + 10 && u.y >= jy - 10 && u.y <= jy + jh + 10) {
          u.trapped = true;
          u.x = Math.max(jx + 14, Math.min(jx + jw - 14, u.x));
          caught++;
        }
      }
      spawnBurst(state.effects, pt.x, pt.y, '#cbd5e1', 12);
      audio.playBounce(caught > 0 ? 150 : 280, 0, 'wall');
      return;
    }

    if (tool.trap && !forceErase) {
      if (!s.traps) s.traps = [];
      if (s.traps.length < 12) {
        s.traps.push({
          x: pt.x,
          cageY: 44, // hangs high overhead until sprung!
          state: 'armed', // 'armed' | 'falling' | 'closed'
        });
        spawnBurst(state.effects, pt.x, s.groundRow * TILE - 6, '#fde047', 8);
        audio.playBounce(600, 0, 'top');
      }
      return;
    }

    if (tool.spawn && !forceErase) {
      if (s.units.length < 260) {
        const u = makeUnit(tool.spawn, pt.x, pt.y);
        // If spawned inside a placed iron jail cell, lock them right inside it!
        if (s.jails) {
          for (const j of s.jails) {
            if (pt.x >= j.x && pt.x <= j.x + j.w && pt.y >= j.y && pt.y <= j.y + j.h) {
              u.trapped = true;
              u.x = Math.max(j.x + 14, Math.min(j.x + j.w - 14, u.x));
              break;
            }
          }
        }
        s.units.push(u);
        spawnBurst(state.effects, pt.x, pt.y, tool.color, 8);
        audio.playBounce(tool.spawn === 'knight' ? 540 : 300, 0, 'top');
      }
      return;
    }

    if (forceErase || tool.erase) {
      // Unlock & remove a jail cell (freeing every prisoner trapped inside!)
      if (s.jails) {
        for (let ji = s.jails.length - 1; ji >= 0; ji--) {
          const j = s.jails[ji];
          if (pt.x >= j.x && pt.x <= j.x + j.w && pt.y >= j.y && pt.y <= j.y + j.h) {
            s.jails.splice(ji, 1);
            for (const u of s.units) {
              if (u.trapped && u.x >= j.x - 16 && u.x <= j.x + j.w + 16 && u.y >= j.y - 24 && u.y <= j.y + j.h + 24) {
                u.trapped = false;
              }
            }
            spawnBurst(state.effects, j.x + j.w * 0.5, j.y + j.h * 0.5, '#facc15', 14);
            audio.playCrack(1);
            return;
          }
        }
      }
      if (s.blocks.has(key)) {
        const old = s.blocks.get(key);
        s.blocks.delete(key);
        const def = LEGO_PALETTE.find((p) => p.id === old);
        spawnBurst(state.effects, col * TILE + TILE * 0.5, row * TILE + TILE * 0.5, def?.color || '#94a3b8', 7);
        audio.playCrack(1);
      }
    } else if (s.blocks.get(key) !== tool.id) {
      s.blocks.set(key, tool.id);
      spawnBurst(state.effects, col * TILE + TILE * 0.5, row * TILE + TILE * 0.5, tool.top, 4);
      audio.playBounce(400 + s.selected * 30, 0, 'top');
    }
  }

  function onDown(e) {
    if (state.mode !== 'lego' || !state.lego) return;
    audio.unlock();
    const s = state.lego;
    const pt = getPos(e);

    const hb = getHotbarRect(window.innerWidth, window.innerHeight);
    if (pt.x >= hb.x && pt.x <= hb.x + hb.w && pt.y >= hb.y && pt.y <= hb.y + hb.h) {
      const idx = Math.floor((pt.x - (hb.x + 9)) / (hb.slotW + hb.gap));
      if (idx >= 0 && idx < LEGO_PALETTE.length) {
        s.selected = idx;
        audio.playBounce(500, 0, 'top');
      }
      return;
    }

    e.preventDefault();
    s.drawing = !LEGO_PALETTE[s.selected].spawn && !LEGO_PALETTE[s.selected].jail && !LEGO_PALETTE[s.selected].trap && !LEGO_PALETTE[s.selected].key;
    s.erasing = e.button === 2;
    applyAt(s, pt, s.erasing);
  }

  function onMove(e) {
    if (state.mode !== 'lego' || !state.lego) return;
    const s = state.lego;
    const pt = getPos(e);
    s.hover = { col: Math.floor(pt.x / TILE), row: Math.floor(pt.y / TILE), x: pt.x, y: pt.y };
    if (s.drawing) {
      const hb = getHotbarRect(window.innerWidth, window.innerHeight);
      if (pt.y < hb.y - 4) applyAt(s, pt, s.erasing);
    }
  }

  function onUp() {
    if (state.lego) {
      state.lego.drawing = false;
      state.lego.erasing = false;
    }
  }

  function onCtx(e) {
    if (state.mode === 'lego') e.preventDefault();
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', onCtx);
}

export function updateLego(s, effects, dt) {
  const groundY = s.groundRow * TILE - 22;
  const maxX = Math.max(300, window.innerWidth - 28);
  const keys = s.keys || new Set();

  // One-time instant knight rescue charge so kids see the huge legion right away!
  if (s.armyVersion !== 2) {
    s.armyVersion = 2;
    for (let i = 0; i < 80; i++) {
      const colOff = i % 8;
      const rowOff = Math.floor(i / 8);
      s.units.push(makeUnit('knight', (1 + colOff * 0.6) * TILE, groundY - rowOff * 18));
    }
    for (let i = 0; i < 10; i++) {
      s.units.push(makeUnit('goodtroll', (1.2 + (i % 5) * 0.8) * TILE, groundY - 14 - Math.floor(i / 5) * 24));
    }
    spawnBurst(effects, 3 * TILE, groundY - 30, '#38bdf8', 20);
    audio.playWinner();
  }

  // Automatic wave spawning turned OFF so the kids control spawning manually!
  s.waveTimer = null;

  for (let i = s.units.length - 1; i >= 0; i--) {
    const u = s.units[i];
    if (!u) continue;
    u.hop += dt * 7;
    if (u.cd > 0) u.cd -= dt;
    if (u.slash > 0) u.slash = Math.max(0, u.slash - dt * 3.5);

    // Hero Knight King is player-controlled (WASD or Arrows); Orc Kings are EVIL AI bosses!
    if (u.isKing && !u.isOrcKing) {
      let mx = 0;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (mx !== 0) {
        u.x += mx * 260 * dt;
        u.dir = mx > 0 ? 1 : -1;
      }
      if ((keys.has('w') || keys.has('arrowup')) && Math.abs(u.vy || 0) < 1) {
        u.vy = -420;
      }
      u.vy = (u.vy || 0) + 980 * dt;
      u.y += u.vy * dt;
      // Land on ground or highest LEGO brick
      const kCol = Math.floor(u.x / TILE);
      let kSupport = groundY;
      for (let r = Math.max(0, Math.floor((u.y + 18) / TILE)); r <= s.groundRow; r++) {
        if (s.blocks.has(`${kCol},${r}`)) {
          kSupport = r * TILE - 22;
          break;
        }
      }
      if (u.y >= kSupport) {
        u.y = kSupport;
        u.vy = 0;
      }
      // Immortal hero kings!
      u.hp = u.maxHp;
      u.x = Math.max(28, Math.min(maxX, u.x));

      // Slash nearby enemies automatically!
      if (u.cd <= 0) {
        for (let j = s.units.length - 1; j >= 0; j--) {
          const e = s.units[j];
          if (e.team === u.team || e.isKing) continue;
          if (Math.hypot(e.x - u.x, e.y - u.y) < 72) {
            u.cd = 0.25;
            u.slash = 1;
            e.hp -= 55;
            spawnBurst(effects, e.x, e.y, '#fde047', 10);
            if (e.hp <= 0) {
              spawnBurst(effects, e.x, e.y, '#22c55e', 16);
              audio.playCrack(1);
              s.units.splice(j, 1);
              if (j < i) i--;
            }
            break;
          }
        }
      }
      continue;
    }
    // Stand on top of the highest LEGO brick directly underneath the unit!
    const col = Math.floor(u.x / TILE);
    let supportY = groundY;
    const startRow = Math.max(0, Math.floor((u.y + 18) / TILE));
    for (let r = startRow; r <= s.groundRow; r++) {
      if (s.blocks.has(`${col},${r}`)) {
        supportY = r * TILE - 22;
        break;
      }
    }
    u.y += (supportY - u.y) * Math.min(1, dt * 10);

    // Find closest enemy
    let targetIdx = -1;
    let best = Infinity;
    for (let j = 0; j < s.units.length; j++) {
      const other = s.units[j];
      if (other.team === u.team) continue;
      const d = Math.abs(other.x - u.x);
      if (d < best) {
        best = d;
        targetIdx = j;
      }
    }

    if (u.trapped) {
      // Caught inside a dropped iron cage or jail cell!
      continue;
    }

    // Automatically trap any non-hero unit that walks into a placed iron jail cell!
    if (s.jails && s.jails.length > 0 && !(u.isKing && !u.isOrcKing)) {
      for (const j of s.jails) {
        if (u.x >= j.x && u.x <= j.x + j.w && u.y >= j.y - 16 && u.y <= j.y + j.h + 16) {
          u.trapped = true;
          u.x = Math.max(j.x + 14, Math.min(j.x + j.w - 14, u.x));
          spawnBurst(effects, u.x, u.y, '#cbd5e1', 6);
          break;
        }
      }
      if (u.trapped) continue;
    }

    if (targetIdx !== -1) {
      const target = s.units[targetIdx];
      const dx = target.x - u.x;
      u.dir = dx >= 0 ? 1 : -1;

      // Purple Bad Trolls can SMASH right through LEGO castle bricks!
      if (u.isTroll && !u.isGoodTroll && u.cd <= 0) {
        const checkCol = Math.floor((u.x + u.dir * 26) / TILE);
        const checkRow = s.groundRow - 1;
        const bKey = `${checkCol},${checkRow}`;
        if (s.blocks.has(bKey)) {
          const old = s.blocks.get(bKey);
          s.blocks.delete(bKey);
          const upperKey = `${checkCol},${checkRow - 1}`;
          if (s.blocks.has(upperKey)) s.blocks.delete(upperKey);
          const def = LEGO_PALETTE.find((p) => p.id === old);
          spawnBurst(effects, checkCol * TILE + TILE * 0.5, checkRow * TILE + TILE * 0.5, def?.color || '#94a3b8', 12);
          audio.playCrack(1);
          u.cd = 0.75;
          u.slash = 1;
        }
      }

      if (u.isArcher || u.isCatapult) {
        // Ranged archers & catapults stand firm and fire arcing shots at enemies!
        if (u.cd <= 0 && best < 950) {
          u.cd = u.isCatapult ? 1.8 : 0.75;
          u.slash = 1;
          const t = u.isCatapult ? 0.9 : 0.45;
          const gx = target.x - u.x;
          const gy = target.y - u.y;
          if (!s.projectiles) s.projectiles = [];
          s.projectiles.push({
            x: u.x,
            y: u.y - 16,
            vx: gx / t,
            vy: (gy - 0.5 * 520 * t * t) / t,
            isBoulder: u.isCatapult,
          });
          audio.playBounce(u.isCatapult ? 220 : 620, 0, 'top');
        }
      } else if (best > 28) {
        u.x += u.dir * (u.team === 'knight' ? 78 : 70) * dt;
      } else if (u.cd <= 0) {
        u.cd = 0.55;
        u.slash = 1;
        target.hp -= 16;
        spawnBurst(effects, target.x, target.y - 6, u.team === 'knight' ? '#fde047' : '#4ade80', 6);
        if (target.hp <= 0) {
          spawnBurst(effects, target.x, target.y, target.team === 'knight' ? '#38bdf8' : '#22c55e', 14);
          audio.playCrack(1);
          s.units.splice(targetIdx, 1);
          if (targetIdx < i) i--;
        }
      }
    }
    u.x = Math.max(28, Math.min(maxX, u.x));
  }

  // Update booby-trap dropping cages!
  if (!s.traps) s.traps = [];
  for (const tr of s.traps) {
    if (tr.state === 'armed') {
      const trigger = s.units.find((u) => u.team === 'orc' && !u.trapped && Math.abs(u.x - tr.x) < 28);
      if (trigger) {
        tr.state = 'falling';
        audio.playShockwave();
      }
    } else if (tr.state === 'falling') {
      tr.cageY += 760 * dt;
      const targetY = s.groundRow * TILE - 56;
      if (tr.cageY >= targetY) {
        tr.cageY = targetY;
        tr.state = 'closed';
        audio.playCrack(2);
        spawnBurst(effects, tr.x, s.groundRow * TILE - 8, '#cbd5e1', 16);
        for (const u of s.units) {
          if (u.team === 'orc' && Math.abs(u.x - tr.x) < 34) {
            u.trapped = true;
          }
        }
      }
    }
  }

  // Update flying arrows & catapult boulders!
  if (!s.projectiles) s.projectiles = [];
  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const pr = s.projectiles[i];
    pr.vy += 520 * dt;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    if (pr.y > s.groundRow * TILE || pr.x < -30 || pr.x > window.innerWidth + 30) {
      if (pr.isBoulder) spawnBurst(effects, pr.x, Math.min(pr.y, s.groundRow * TILE), '#94a3b8', 12);
      s.projectiles.splice(i, 1);
      continue;
    }
    for (let j = s.units.length - 1; j >= 0; j--) {
      const e = s.units[j];
      if (e.team === 'knight') continue;
      if (Math.hypot(pr.x - e.x, pr.y - e.y) < (pr.isBoulder ? 34 : 20)) {
        e.hp -= pr.isBoulder ? 55 : 22;
        spawnBurst(effects, pr.x, pr.y, pr.isBoulder ? '#fb923c' : '#fde047', pr.isBoulder ? 16 : 6);
        audio.playCrack(1);
        if (e.hp <= 0) s.units.splice(j, 1);
        s.projectiles.splice(i, 1);
        break;
      }
    }
  }
}

export function renderLego(ctx, width, height, box, s, effects) {
  // Crisp bright sky backdrop
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#1e3a5f');
  sky.addColorStop(0.55, '#3b82f6');
  sky.addColorStop(1, '#93c5fd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Subtle LEGO grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < width; x += TILE) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 0; y < height; y += TILE) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();

  // Studded LEGO bricks
  for (const [key, id] of s.blocks.entries()) {
    const [cs, rs] = key.split(',');
    const def = LEGO_PALETTE.find((p) => p.id === id);
    if (!def) continue;
    drawLegoBrick(ctx, Number(cs) * TILE, Number(rs) * TILE, TILE, def);
  }

  // Hover outline / GIANT visible Golden Key cursor when Key is selected!
  if (s.hover && LEGO_PALETTE[s.selected].key) {
    const kx = s.hover.x ?? (s.hover.col * TILE + TILE * 0.5);
    const ky = s.hover.y ?? (s.hover.row * TILE + TILE * 0.5);
    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(-0.45);
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 3;
    // Key ring
    ctx.beginPath();
    ctx.arc(-14, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.arc(-14, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    // Key shaft & teeth
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3, -4, 34, 8);
    ctx.strokeRect(-3, -4, 34, 8);
    ctx.fillRect(14, 4, 6, 10);
    ctx.strokeRect(14, 4, 6, 10);
    ctx.fillRect(23, 4, 6, 13);
    ctx.strokeRect(23, 4, 6, 13);
    ctx.restore();
  } else if (s.hover && !LEGO_PALETTE[s.selected].spawn) {
    ctx.strokeStyle = LEGO_PALETTE[s.selected].erase ? '#ef4444' : '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(s.hover.col * TILE + 1, s.hover.row * TILE + 1, TILE - 2, TILE - 2);
  }

  // LEGO minifig Knights, Archers, Catapults, Orcs & Trolls!
  for (const u of s.units) {
    drawLegoUnit(ctx, u);
  }

  // Placed iron jail cells!
  if (s.jails) {
    for (const j of s.jails) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(j.x, j.y, j.w, j.h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(j.x, j.y, j.w, j.h);
      // Heavy top & bottom beams
      ctx.fillStyle = '#475569';
      ctx.fillRect(j.x - 2, j.y - 4, j.w + 4, 8);
      ctx.fillRect(j.x - 2, j.y + j.h - 4, j.w + 4, 8);
      // Vertical iron bars
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      for (let bx = j.x + 12; bx < j.x + j.w - 6; bx += 13) {
        ctx.beginPath();
        ctx.moveTo(bx, j.y);
        ctx.lineTo(bx, j.y + j.h);
        ctx.stroke();
      }
      // Gold padlock icon
      ctx.fillStyle = '#facc15';
      ctx.fillRect(j.x + j.w * 0.5 - 6, j.y + j.h * 0.5 - 5, 12, 10);
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 2;
      ctx.strokeRect(j.x + j.w * 0.5 - 6, j.y + j.h * 0.5 - 5, 12, 10);
      ctx.restore();
    }
  }

  // Dropping iron booby-trap cages!
  if (s.traps) {
    const gy = s.groundRow * TILE;
    for (const tr of s.traps) {
      ctx.save();
      // Pressure plate on the ground
      ctx.fillStyle = tr.state === 'armed' ? '#fde047' : '#64748b';
      ctx.fillRect(tr.x - 26, gy - 5, 52, 6);

      // Faint rope/cable holding the hanging cage
      if (tr.state !== 'closed') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tr.x, 0);
        ctx.lineTo(tr.x, tr.cageY);
        ctx.stroke();
      }

      // Iron cage frame & vertical bars!
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.fillRect(tr.x - 30, tr.cageY, 60, 56);
      ctx.strokeRect(tr.x - 30, tr.cageY, 60, 56);
      ctx.lineWidth = 2;
      for (let bx = -20; bx <= 20; bx += 10) {
        ctx.beginPath();
        ctx.moveTo(tr.x + bx, tr.cageY);
        ctx.lineTo(tr.x + bx, tr.cageY + 56);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Flying arrows & catapult boulders!
  if (s.projectiles) {
    for (const pr of s.projectiles) {
      ctx.save();
      if (pr.isBoulder) {
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Particles
  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.fillStyle = pt.color || '#fef08a';
    ctx.fillRect(pt.x - 4, pt.y - 4, 8, 8);
    ctx.restore();
  }

  // Hotbar
  const hb = getHotbarRect(width, height);
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(hb.x, hb.y, hb.w, hb.h, 14);
  ctx.fill();
  ctx.stroke();

  LEGO_PALETTE.forEach((def, idx) => {
    const sx = hb.x + 9 + idx * (hb.slotW + hb.gap);
    const sy = hb.y + 6;
    const isSel = idx === s.selected;
    ctx.fillStyle = isSel ? 'rgba(254, 240, 138, 0.25)' : 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = isSel ? '#fef08a' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = isSel ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.roundRect(sx, sy, hb.slotW, hb.h - 12, 8);
    ctx.fill();
    ctx.stroke();

    if (def.erase) {
      ctx.font = '800 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f87171';
      ctx.fillText('✕', sx + hb.slotW * 0.5, sy + 16);
    } else if (def.throne) {
      ctx.font = '800 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👑', sx + hb.slotW * 0.5, sy + 15);
    } else if (def.key) {
      // Crisp bright drawn golden key icon right on the hotbar button!
      ctx.save();
      ctx.translate(sx + hb.slotW * 0.5, sy + 16);
      ctx.rotate(-0.4);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-8, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-2, -2, 16, 4);
      ctx.strokeRect(-2, -2, 16, 4);
      ctx.fillRect(8, 2, 3, 5);
      ctx.fillRect(12, 2, 3, 6);
      ctx.restore();
    } else if (def.jail) {
      ctx.font = '800 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔒', sx + hb.slotW * 0.5, sy + 15);
    } else if (def.trap) {
      ctx.font = '800 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🪤', sx + hb.slotW * 0.5, sy + 15);
    } else if (def.spawn) {
      ctx.font = '800 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        def.spawn === 'knight' ? '🛡'
          : def.spawn === 'archer' ? '🏹'
          : def.spawn === 'catapult' ? '☄️'
          : def.spawn === 'troll' ? '👾'
          : def.spawn === 'knightking' ? '👑'
          : def.spawn === 'orcking' ? '🤴'
          : '👹',
        sx + hb.slotW * 0.5,
        sy + 15
      );
    } else {
      drawLegoBrick(ctx, sx + hb.slotW * 0.5 - 11, sy + 5, 22, def);
    }

    ctx.font = '700 10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = isSel ? '#fef08a' : 'rgba(255, 255, 255, 0.8)';
    ctx.fillText(def.name, sx + hb.slotW * 0.5, sy + hb.h - 14);
  });
  ctx.restore();
}

function drawLegoBrick(ctx, x, y, size, def) {
  ctx.save();
  if (def.throne) {
    // BIG gleaming Royal Throne (gray & gold, 2x wider & taller!)
    const tx = x - size * 0.5;
    const ty = y - size * 1.1;
    const tw = size * 2;
    const th = size * 2.1;
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 2;
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeRect(tx, ty, tw, th);
    ctx.fillStyle = '#475569'; // gray royal cushion
    ctx.fillRect(tx + tw * 0.14, ty + th * 0.52, tw * 0.72, th * 0.28);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(tx + tw * 0.12, ty - 6, tw * 0.16, 10);
    ctx.fillRect(tx + tw * 0.42, ty - 10, tw * 0.16, 14);
    ctx.fillRect(tx + tw * 0.72, ty - 6, tw * 0.16, 10);
    ctx.restore();
    return;
  }
  ctx.fillStyle = def.color;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = def.top;
  ctx.fillRect(x, y, size, Math.max(4, size * 0.18));
  ctx.fillStyle = def.dark;
  ctx.fillRect(x, y + size - Math.max(4, size * 0.15), size, Math.max(4, size * 0.15));

  // Classic LEGO studs on top!
  ctx.fillStyle = def.top;
  const studR = Math.max(2, size * 0.1);
  ctx.beginPath();
  ctx.arc(x + size * 0.28, y + size * 0.36, studR, 0, Math.PI * 2);
  ctx.arc(x + size * 0.72, y + size * 0.36, studR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  ctx.restore();
}

function drawLegoUnit(ctx, u) {
  ctx.save();
  const hop = u.isCatapult ? 0 : Math.abs(Math.sin(u.hop)) * 3;
  const sc = u.isKing && !u.isOrcKing ? 2.7 : u.isTroll ? 1.85 : u.isOrcKing ? 1.6 : 1;
  const lift = u.isKing && !u.isOrcKing ? 34 : u.isTroll ? 14 : u.isOrcKing ? 10 : 0;
  ctx.translate(u.x, u.y - hop - lift);
  ctx.scale(u.dir * sc, sc);

  // Wooden LEGO Catapult with launching arm!
  if (u.isCatapult) {
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-16, 4, 32, 10);
    ctx.strokeRect(-16, 4, 32, 10);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(-10, 15, 5, 0, Math.PI * 2);
    ctx.arc(10, 15, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(-4, 4);
    ctx.rotate(u.slash > 0.2 ? 0.45 : -0.65);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-2, -22, 5, 24);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(0, -23, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (u.slash > 0.1) {
    ctx.strokeStyle = u.team === 'knight' ? '#fef08a' : '#86efac';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(10, -4, 16, -0.8, 0.8);
    ctx.stroke();
  }

  // Minifig legs
  ctx.fillStyle = u.isBadKnight ? '#18181b' : u.team === 'knight' ? '#1e3a8a' : '#052e16';
  ctx.fillRect(-7, 8, 5, 13);
  ctx.fillRect(2, 8, 5, 13);

  // Minifig torso
  ctx.fillStyle = (u.isKing && !u.isOrcKing) ? '#2563eb' : u.isPrincess ? '#f472b6' : u.isGoodOrc ? '#10b981' : u.isBadKnight ? '#b91c1c' : u.isGoodTroll ? '#06b6d4' : u.isTroll ? '#6d28d9' : u.team === 'knight' ? '#94a3b8' : '#16a34a';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-9, -6, 18, 15);
  ctx.strokeRect(-9, -6, 18, 15);

  // Minifig head (yellow for knight, green for orc, purple for troll!)
  ctx.fillStyle = u.isTroll ? '#a78bfa' : u.team === 'knight' ? '#fde047' : '#4ade80';
  ctx.beginPath();
  ctx.roundRect(-7, -20, 14, 13, 3);
  ctx.fill();
  ctx.stroke();

  // Angry evil face for Orc Kings, happy good face for Knight Kings!
  if (u.isOrcKing) {
    // Glowing red eyes
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-3, -14, 2.2, 0, Math.PI * 2);
    ctx.arc(3.5, -14, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Slanted angry eyebrows
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.lineTo(-1, -15.5);
    ctx.moveTo(6, -18);
    ctx.lineTo(1.5, -15.5);
    ctx.stroke();
    // Angry grimace frown!
    ctx.beginPath();
    ctx.moveTo(-4, -9);
    ctx.quadraticCurveTo(0, -12, 4, -9);
    ctx.stroke();
  } else if (u.isKing) {
    // Happy good-guy hero face!
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-3, -14, 1.8, 0, Math.PI * 2);
    ctx.arc(3, -14, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -12, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Golden crown for the LEGO King!
  if (u.isKing) {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, -20);
    ctx.lineTo(-7, -29);
    ctx.lineTo(-3, -24);
    ctx.lineTo(0, -31);
    ctx.lineTo(3, -24);
    ctx.lineTo(7, -29);
    ctx.lineTo(7, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sword / Axe
  ctx.fillStyle = u.team === 'knight' ? '#e2e8f0' : '#78350f';
  ctx.fillRect(9, -14, 4, 18);

  // Mini HP bar
  const ratio = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(-10, -28, 20, 3.5);
  ctx.fillStyle = u.team === 'knight' ? '#38bdf8' : '#ef4444';
  ctx.fillRect(-10, -28, 20 * ratio, 3.5);

  ctx.restore();

  if (u.isKing && u.isLeadKing) {
    ctx.save();
    ctx.font = '800 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = u.isOrcKing ? '#ef4444' : '#fef08a';
    const labelY = u.isOrcKing ? u.y - 78 : u.y - 122;
    ctx.fillText(u.isOrcKing ? 'EVIL ORC KING' : 'P1 (WASD / ARROWS)', u.x, labelY);
    ctx.restore();
  }
}
