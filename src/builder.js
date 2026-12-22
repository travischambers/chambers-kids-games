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
  };
  resetBuilder(b);
  return b;
}

export function resetBuilder(b) {
  b.blocks.clear();
  b.cols = Math.ceil(window.innerWidth / TILE);
  b.rows = Math.ceil(window.innerHeight / TILE);
  b.groundRow = Math.max(8, b.rows - 3);

  // Lush blocky grass & dirt ground!
  for (let c = 0; c <= b.cols; c++) {
    b.blocks.set(`${c},${b.groundRow}`, 'grass');
    for (let r = b.groundRow + 1; r <= b.rows + 1; r++) {
      b.blocks.set(`${c},${r}`, 'wood');
    }
  }

  // Cute inviting starter castle gate in the center so kids can build right onto it!
  const mid = Math.floor(b.cols * 0.5);
  const g = b.groundRow;
  for (let r = g - 1; r >= g - 4; r--) {
    b.blocks.set(`${mid - 4},${r}`, 'stone');
    b.blocks.set(`${mid - 3},${r}`, 'stone');
    b.blocks.set(`${mid + 3},${r}`, 'stone');
    b.blocks.set(`${mid + 4},${r}`, 'stone');
  }
  for (let c = mid - 4; c <= mid + 4; c++) {
    b.blocks.set(`${c},${g - 5}`, 'stone');
  }
  // Castle battlements + glowing torches + pink/gold banner accents!
  for (let c = mid - 4; c <= mid + 4; c += 2) {
    b.blocks.set(`${c},${g - 6}`, 'stone');
  }
  b.blocks.set(`${mid - 4},${g - 7}`, 'torch');
  b.blocks.set(`${mid + 4},${g - 7}`, 'torch');
  b.blocks.set(`${mid},${g - 6}`, 'pink');
  b.blocks.set(`${mid},${g - 7}`, 'gold');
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

  // 2. Render all placed blocks with tactile 3D bevels!
  for (const [key, id] of b.blocks.entries()) {
    const [cs, rs] = key.split(',');
    const c = Number(cs);
    const r = Number(rs);
    const def = PALETTE.find((p) => p.id === id);
    if (!def) continue;
    drawBlock(ctx, c * TILE, r * TILE, TILE, def);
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
