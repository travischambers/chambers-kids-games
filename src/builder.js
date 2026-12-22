import { audio } from './audio.js';
import { spawnBurst } from './effects.js';

/**
 * Minecraft-style 2D Block Castle Builder!
 * - Left-click / drag to place blocks on the crisp grid.
 * - Right-click (or pick Eraser) to break blocks with flying crumbs!
 * - Includes Stone, Brick, Wood, Grass, PINK, Gold, Glass, Torch, and Eraser.
 * - Press 1-9 to switch blocks quickly, R to reset to the starter archway.
 */
const TILE = 36;

export const PALETTE = [
  { id: 'stone', name: 'Stone', color: '#94a3b8', top: '#cbd5e1', dark: '#475569' },
  { id: 'brick', name: 'Brick', color: '#dc2626', top: '#f87171', dark: '#7f1d1d' },
  { id: 'wood', name: 'Wood', color: '#b45309', top: '#d97706', dark: '#78350f' },
  { id: 'grass', name: 'Grass', color: '#16a34a', top: '#4ade80', dark: '#14532d' },
  { id: 'pink', name: 'Pink', color: '#ff4fa3', top: '#ff99cc', dark: '#9e1359' },
  { id: 'gold', name: 'Gold', color: '#eab308', top: '#fef08a', dark: '#854d0e' },
  { id: 'glass', name: 'Glass', color: 'rgba(125, 211, 252, 0.55)', top: 'rgba(224, 242, 254, 0.85)', dark: '#0284c7' },
  { id: 'torch', name: 'Glow', color: '#fde047', top: '#fef9c3', dark: '#ca8a04', glow: true },
  { id: 'toilet', name: 'Toilet', color: '#f8fafc', top: '#e2e8f0', dark: '#94a3b8', toilet: true },
  { id: 'erase', name: 'Break', color: '#1e293b', top: '#f87171', dark: '#0f172a', erase: true },
];

export function createBuilderState() {
  const b = {
    blocks: new Map(), // "col,row" -> palette id
    selected: 0,
    drawing: false,
    erasing: false,
    hover: null,
    cols: 0,
    rows: 0,
    groundRow: 0,
    clouds: [
      { x: 0.12, y: 0.14, s: 1.1, v: 0.008 },
      { x: 0.45, y: 0.10, s: 1.4, v: 0.006 },
      { x: 0.78, y: 0.18, s: 0.95, v: 0.01 },
    ],
    animals: [],
  };
  resetBuilder(b);
  return b;
}

export function resetBuilder(b) {
  b.blocks.clear();
  b.cols = Math.ceil(window.innerWidth / TILE);
  b.rows = Math.ceil(window.innerHeight / TILE);
  b.groundRow = Math.max(10, b.rows - 3);

  // Lush blocky grass & dirt ground!
  for (let c = 0; c <= b.cols; c++) {
    b.blocks.set(`${c},${b.groundRow}`, 'grass');
    for (let r = b.groundRow + 1; r <= b.rows + 1; r++) {
      b.blocks.set(`${c},${r}`, 'wood');
    }
  }

  // GRAND PINK & GOLD CASTLE with twin towers, glass windows, lanterns & a bathroom!
  const mid = Math.floor(b.cols * 0.5);
  const g = b.groundRow;

  // Main pink courtyard wall
  for (let c = mid - 6; c <= mid + 6; c++) {
    for (let r = g - 5; r <= g - 1; r++) {
      b.blocks.set(`${c},${r}`, 'pink');
    }
  }

  // Arched wooden front gate opening (with cozy open interior!)
  for (let c = mid - 1; c <= mid + 1; c++) {
    for (let r = g - 3; r <= g - 1; r++) {
      b.blocks.delete(`${c},${r}`);
    }
  }
  b.blocks.set(`${mid},${g - 4}`, 'gold');

  // Cute castle bathroom right inside the left side!
  b.blocks.delete(`${mid - 4},${g - 1}`);
  b.blocks.delete(`${mid - 4},${g - 2}`);
  b.blocks.set(`${mid - 4},${g - 1}`, 'toilet');

  // Sparkling glass sky windows
  b.blocks.set(`${mid - 3},${g - 3}`, 'glass');
  b.blocks.set(`${mid + 3},${g - 3}`, 'glass');
  b.blocks.set(`${mid - 4},${g - 4}`, 'glass');
  b.blocks.set(`${mid + 4},${g - 4}`, 'glass');

  // Tall twin left & right Pink/Gold Towers!
  for (const side of [-1, 1]) {
    const tc = mid + side * 6;
    for (let r = g - 10; r <= g - 1; r++) {
      b.blocks.set(`${tc - 1},${r}`, 'pink');
      b.blocks.set(`${tc},${r}`, 'pink');
      b.blocks.set(`${tc + 1},${r}`, 'pink');
    }
    // Tower glass windows
    b.blocks.set(`${tc},${g - 7}`, 'glass');
    b.blocks.set(`${tc},${g - 9}`, 'glass');
    // Golden crown battlements & glowing lanterns!
    b.blocks.set(`${tc - 1},${g - 11}`, 'gold');
    b.blocks.set(`${tc + 1},${g - 11}`, 'gold');
    b.blocks.set(`${tc},${g - 11}`, 'gold');
    b.blocks.set(`${tc},${g - 12}`, 'gold');
    b.blocks.set(`${tc},${g - 13}`, 'torch');
  }

  // Center roof battlements + lanterns
  for (let c = mid - 4; c <= mid + 4; c += 2) {
    b.blocks.set(`${c},${g - 6}`, 'gold');
  }
  b.blocks.set(`${mid - 2},${g - 6}`, 'torch');
  b.blocks.set(`${mid + 2},${g - 6}`, 'torch');

  // Cute roaming blocky Minecraft-style animals!
  const types = ['sheep', 'pig', 'cow', 'chicken', 'sheep', 'sheep', 'chicken', 'cow', 'lion', 'lion'];
  b.animals = types.map((type, idx) => ({
    type,
    x: 80 + (idx / types.length) * Math.max(400, window.innerWidth - 160),
    dir: idx % 2 === 0 ? 1 : -1,
    speed: type === 'lion' ? 76 : type === 'chicken' ? 42 : type === 'pig' ? 30 : 26,
    hopPhase: Math.random() * Math.PI * 2,
    turnTimer: 2 + Math.random() * 4,
    nomTimer: 0,
  }));
}

export function resizeBuilder(b) {
  b.cols = Math.ceil(window.innerWidth / TILE);
  b.rows = Math.ceil(window.innerHeight / TILE);
}

function getHotbarRect(width, height) {
  const slotW = 54;
  const gap = 6;
  const totalW = PALETTE.length * slotW + (PALETTE.length - 1) * gap + 18;
  return {
    x: width * 0.5 - totalW * 0.5,
    y: height - 68,
    w: totalW,
    h: 56,
    slotW,
    gap,
  };
}

export function setupBuilderInput(canvas, state) {
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function applyBlockAt(b, pt, forceErase = false) {
    const col = Math.floor(pt.x / TILE);
    const row = Math.floor(pt.y / TILE);
    if (col < 0 || row < 0) return;
    const key = `${col},${row}`;
    const tool = PALETTE[b.selected];

    if (forceErase || tool.erase) {
      const old = b.blocks.get(key);
      if (old) {
        b.blocks.delete(key);
        const oldDef = PALETTE.find((p) => p.id === old);
        spawnBurst(state.effects, col * TILE + TILE * 0.5, row * TILE + TILE * 0.5, oldDef?.color || '#cbd5e1', 8);
        audio.playCrack(1);
      }
    } else if (a.type === 'lion') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-19, -22, 36, 17);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-19, -18);
    ctx.lineTo(-27, -26);
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(8, -30, 18, 22);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(14, -26, 12, 14);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(21, -23, 3, 3);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-15, -5, 5, 6);
    ctx.fillRect(10, -5, 5, 6);
    if (a.nomTimer > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NOM!', 0, -34);
    }
  } else {
      if (b.blocks.get(key) !== tool.id) {
        b.blocks.set(key, tool.id);
        spawnBurst(state.effects, col * TILE + TILE * 0.5, row * TILE + TILE * 0.5, tool.top, 5);
        audio.playBounce(360 + b.selected * 35, (pt.x / window.innerWidth) * 1.4 - 0.7, 'top');
      }
    }
  }

  function onDown(e) {
    if (state.mode !== 'builder' || !state.builder) return;
    audio.unlock();
    const b = state.builder;
    const pt = getPos(e);

    // Check hotbar clicks first!
    const hb = getHotbarRect(window.innerWidth, window.innerHeight);
    if (pt.x >= hb.x && pt.x <= hb.x + hb.w && pt.y >= hb.y && pt.y <= hb.y + hb.h) {
      const idx = Math.floor((pt.x - (hb.x + 9)) / (hb.slotW + hb.gap));
      if (idx >= 0 && idx < PALETTE.length) {
        b.selected = idx;
        audio.playBounce(500, 0, 'top');
      }
      return;
    }

    e.preventDefault();
    b.drawing = true;
    b.erasing = e.button === 2;
    applyBlockAt(b, pt, b.erasing);
  }

  function onMove(e) {
    if (state.mode !== 'builder' || !state.builder) return;
    const b = state.builder;
    const pt = getPos(e);
    b.hover = { col: Math.floor(pt.x / TILE), row: Math.floor(pt.y / TILE) };
    if (b.drawing) {
      const hb = getHotbarRect(window.innerWidth, window.innerHeight);
      if (pt.y < hb.y - 4) {
        applyBlockAt(b, pt, b.erasing);
      }
    }
  }

  function onUp() {
    if (state.builder) {
      state.builder.drawing = false;
      state.builder.erasing = false;
    }
  }

  function onContext(e) {
    if (state.mode === 'builder') e.preventDefault();
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', onContext);
}

export function updateBuilder(b, dt) {
  for (const cl of b.clouds) {
    cl.x += cl.v * dt;
    if (cl.x > 1.15) cl.x = -0.15;
  }

  // Cute roaming Minecraft-style animals + lions chasing sheep!
  if (!b.animals) return;
  const maxX = Math.max(300, window.innerWidth - 40);
  for (let i = b.animals.length - 1; i >= 0; i--) {
    const a = b.animals[i];
    if (!a) continue;
    a.hopPhase += dt * (a.type === 'lion' ? 11 : a.type === 'chicken' ? 8 : 5);
    if (a.nomTimer > 0) a.nomTimer = Math.max(0, a.nomTimer - dt);

    if (a.type === 'lion') {
      let targetIdx = -1;
      let best = Infinity;
      for (let j = 0; j < b.animals.length; j++) {
        const s = b.animals[j];
        if (s.type !== 'sheep') continue;
        const d = Math.abs(s.x - a.x);
        if (d < best) {
          best = d;
          targetIdx = j;
        }
      }
      if (targetIdx !== -1) {
        const sheep = b.animals[targetIdx];
        a.dir = sheep.x >= a.x ? 1 : -1;
        a.x += a.dir * a.speed * dt;
        if (best < 24) {
          b.animals.splice(targetIdx, 1);
          if (targetIdx < i) i--;
          a.nomTimer = 1.2;
          audio.playCrack(1);
        }
        continue;
      }
    }

    a.turnTimer -= dt;
    if (a.turnTimer <= 0) {
      a.turnTimer = 2 + Math.random() * 4;
      a.dir = Math.random() < 0.5 ? -1 : 1;
    }
    a.x += a.dir * a.speed * dt;
    if (a.x < 40) { a.x = 40; a.dir = 1; }
    if (a.x > maxX) { a.x = maxX; a.dir = -1; }
  }
}

export function renderBuilder(ctx, width, height, box, b, effects) {
  // 1. Bright cheerful Minecraft-style sky!
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#38bdf8');
  sky.addColorStop(0.55, '#7dd3fc');
  sky.addColorStop(1, '#bae6fd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Warm square Minecraft sun!
  ctx.save();
  ctx.shadowColor = '#fef08a';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(width - 132, 48, 62, 62);
  ctx.restore();

  // Fluffy blocky clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const cl of b.clouds) {
    const cx = cl.x * width;
    const cy = cl.y * height;
    const cw = 90 * cl.s;
    const ch = 26 * cl.s;
    ctx.fillRect(cx - cw * 0.5, cy, cw, ch);
    ctx.fillRect(cx - cw * 0.25, cy - ch * 0.55, cw * 0.5, ch * 0.65);
  }

  // Subtle build grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < width; x += TILE) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y < height; y += TILE) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // 2. Render all placed blocks — ALL PINK CASTLE EDITION!
  for (const [key, id] of b.blocks.entries()) {
    const [cs, rs] = key.split(',');
    const c = Number(cs);
    const r = Number(rs);
    const isGround = r >= b.groundRow;
    const def = isGround || id === 'toilet'
      ? PALETTE.find((p) => p.id === id)
      : PALETTE.find((p) => p.id === 'pink');
    if (!def) continue;
    drawBlock(ctx, c * TILE, r * TILE, TILE, def);
  }

  // 2b. Cute roaming Minecraft-style blocky animals on the grass!
  if (b.animals) {
    const groundY = b.groundRow * TILE;
    for (const a of b.animals) {
      drawAnimal(ctx, a, groundY);
    }
  }

  // 3. Hover placement ghost outline
  if (b.hover) {
    const hx = b.hover.col * TILE;
    const hy = b.hover.row * TILE;
    ctx.save();
    ctx.strokeStyle = PALETTE[b.selected].erase ? '#ef4444' : '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(hx + 1, hy + 1, TILE - 2, TILE - 2);
    ctx.restore();
  }

  // 4. Particles (block crumbs!)
  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    const alpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color || '#ffffff';
    ctx.fillRect(pt.x - 4, pt.y - 4, 8, 8);
    ctx.restore();
  }

  // 5. Minimal clean hotbar at bottom center!
  const hb = getHotbarRect(width, height);
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(hb.x, hb.y, hb.w, hb.h, 14);
  ctx.fill();
  ctx.stroke();

  PALETTE.forEach((def, idx) => {
    const sx = hb.x + 9 + idx * (hb.slotW + hb.gap);
    const sy = hb.y + 6;
    const isSel = idx === b.selected;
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
    } else if (def.toilet) {
      ctx.font = '800 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚽', sx + hb.slotW * 0.5, sy + 16);
    } else if (a.type === 'lion') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-19, -22, 36, 17);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-19, -18);
    ctx.lineTo(-27, -26);
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(8, -30, 18, 22);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(14, -26, 12, 14);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(21, -23, 3, 3);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-15, -5, 5, 6);
    ctx.fillRect(10, -5, 5, 6);
    if (a.nomTimer > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NOM!', 0, -34);
    }
  } else {
      drawBlock(ctx, sx + hb.slotW * 0.5 - 11, sy + 5, 22, def);
    }

    ctx.font = '700 10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = isSel ? '#fef08a' : 'rgba(255, 255, 255, 0.78)';
    ctx.fillText(def.name, sx + hb.slotW * 0.5, sy + hb.h - 14);
  });

  ctx.restore();
}

function drawAnimal(ctx, a, groundY) {
  ctx.save();
  const hop = Math.abs(Math.sin(a.hopPhase)) * (a.type === 'chicken' ? 6 : 2.5);
  ctx.translate(a.x, groundY - hop);
  ctx.scale(a.dir, 1);

  if (a.type === 'pig') {
    // Cute blocky pink pig!
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(-16, -20, 32, 16);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(10, -24, 14, 14); // head
    ctx.fillStyle = '#db2777';
    ctx.fillRect(20, -18, 6, 6); // snout
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, -22, 3, 3); // eye
    // Legs
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(-13, -5, 5, 6);
    ctx.fillRect(8, -5, 5, 6);
  } else if (a.type === 'sheep') {
    // Fluffy white blocky sheep!
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-18, -24, 34, 19);
    ctx.strokeRect(-18, -24, 34, 19);
    ctx.fillStyle = '#475569';
    ctx.fillRect(12, -22, 12, 12); // face
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, -19, 3, 3); // eye
    ctx.fillStyle = '#334155';
    ctx.fillRect(-14, -5, 5, 6);
    ctx.fillRect(8, -5, 5, 6);
  } else if (a.type === 'cow') {
    // Cute spotted blocky cow!
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-20, -26, 38, 20);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-12, -22, 10, 8);
    ctx.fillRect(4, -18, 8, 7);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(14, -28, 13, 14); // head
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(22, -24, 3, 3); // eye
    ctx.fillStyle = '#475569';
    ctx.fillRect(-16, -6, 5, 7);
    ctx.fillRect(10, -6, 5, 7);
  } else if (a.type === 'lion') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-19, -22, 36, 17);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-19, -18);
    ctx.lineTo(-27, -26);
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(8, -30, 18, 22);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(14, -26, 12, 14);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(21, -23, 3, 3);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-15, -5, 5, 6);
    ctx.fillRect(10, -5, 5, 6);
    if (a.nomTimer > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NOM!', 0, -34);
    }
  } else {
    // Tiny hopping golden-beaked chicken!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-8, -14, 15, 11);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(3, -18, 4, 4); // comb
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(7, -11, 5, 4); // beak
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, -12, 2, 2); // eye
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-4, -3, 2, 4);
    ctx.fillRect(2, -3, 2, 4);
  }

  ctx.restore();
}

function drawBlock(ctx, x, y, size, def) {
  ctx.save();
  if (def.toilet) {
    // Cute blocky castle toilet for building bathrooms!
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    // Tank
    ctx.fillRect(x + size * 0.18, y + size * 0.16, size * 0.24, size * 0.5);
    ctx.strokeRect(x + size * 0.18, y + size * 0.16, size * 0.24, size * 0.5);
    // Bowl
    ctx.fillRect(x + size * 0.35, y + size * 0.44, size * 0.48, size * 0.3);
    ctx.strokeRect(x + size * 0.35, y + size * 0.44, size * 0.48, size * 0.3);
    // Base
    ctx.fillRect(x + size * 0.32, y + size * 0.72, size * 0.34, size * 0.2);
    ctx.restore();
    return;
  }
  if (def.glow) {
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = def.color;
  ctx.fillRect(x, y, size, size);

  // Top highlight strip
  ctx.fillStyle = def.top;
  ctx.fillRect(x, y, size, Math.max(4, size * 0.2));

  // Bottom shadow strip
  ctx.fillStyle = def.dark;
  ctx.fillRect(x, y + size - Math.max(4, size * 0.16), size, Math.max(4, size * 0.16));

  // Subtle brick mortar lines
  if (def.id === 'brick') {
    ctx.strokeStyle = 'rgba(255, 235, 235, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.5);
    ctx.lineTo(x + size, y + size * 0.5);
    ctx.moveTo(x + size * 0.5, y);
    ctx.lineTo(x + size * 0.5, y + size * 0.5);
    ctx.stroke();
  }

  // Crisp block edge
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  ctx.restore();
}
