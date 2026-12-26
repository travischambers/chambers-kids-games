import { audio } from '../../shared/audio.js';
import { spawnBurst } from '../../shared/effects.js';

/**
 * Ava's Salon Studio — Nails, Hair & Makeup!
 * - Tab 1 (Nails): Graceful illustrated hand with almond nails, 10 polish colors, glitter & stickers.
 * - Tab 2 (Hair & Makeup): Full character view with switchable hairstyles, hair colors, lipstick, blush & eyeshadow!
 */

export const POLISH_COLORS = [
  { id: 'babypink', name: 'Baby Pink', color: '#f9a8d4', shine: '#fce7f3' },
  { id: 'hotpink', name: 'Hot Pink', color: '#ec4899', shine: '#fbcfe8' },
  { id: 'lavender', name: 'Lavender', color: '#c084fc', shine: '#f3e8ff' },
  { id: 'skyblue', name: 'Sky Blue', color: '#38bdf8', shine: '#e0f2fe' },
  { id: 'mint', name: 'Mint', color: '#34d399', shine: '#d1fae5' },
  { id: 'coral', name: 'Coral', color: '#fb7185', shine: '#ffe4e6' },
  { id: 'red', name: 'Cherry', color: '#ef4444', shine: '#fee2e2' },
  { id: 'yellow', name: 'Lemon', color: '#facc15', shine: '#fef9c3' },
  { id: 'gold', name: 'Gold', color: '#eab308', shine: '#fef08a', glitter: true },
  { id: 'pearl', name: 'Pearl', color: '#f8fafc', shine: '#ffffff' },
];

export const NAIL_STICKERS = [
  { id: 'none', emoji: '' },
  { id: 'heart', emoji: '💖' },
  { id: 'star', emoji: '⭐' },
  { id: 'flower', emoji: '🌸' },
  { id: 'bow', emoji: '🎀' },
  { id: 'butterfly', emoji: '🦋' },
];

const HAIR_STYLES = ['Long Waves', 'Ponytail', 'Bob Cut', 'Space Buns', 'High Bun'];
const HAIR_COLORS = [
  { name: 'Brown', c: '#6b4226', hi: '#9c6644' },
  { name: 'Blonde', c: '#e2b153', hi: '#fde68a' },
  { name: 'Black', c: '#1f2937', hi: '#4b5563' },
  { name: 'Auburn', c: '#b45309', hi: '#ea580c' },
  { name: 'Pink', c: '#ec4899', hi: '#f9a8d4' },
  { name: 'Lavender', c: '#a855f7', hi: '#d8b4fe' },
];

const LIP_COLORS = ['#f472b6', '#e11d48', '#fb7185', '#c026d3', '#fb923c', '#fda4af'];
const EYE_SHADOWS = ['#f9a8d4', '#c084fc', '#7dd3fc', '#6ee7b7', '#fde047', '#fda4af'];
const OUTFIT_COLORS = ['#ec4899', '#a855f7', '#38bdf8', '#facc15', '#34d399', '#fb7185'];

export function createNailState() {
  return {
    tab: 'makeup', // 'nails' | 'makeup' — start showing the full girl so Ava sees her face & body right away!
    nails: Array.from({ length: 5 }, () => ({
      base: false,
      color: '#fde8f0',
      shine: '#ffffff',
      topCoat: false,
      glitter: false,
      sticker: '',
      painted: false,
      dry: false,
    })),
    dryerTimer: 0,
    selectedColor: 1,
    tool: 'base',
    selectedSticker: 1,
    hover: null,
    buttons: [],
    skinTone: '#f3c6a5',
    skinShadow: '#dfab84',
    hairStyle: 0,
    hairColor: 0,
    lipColor: 0,
    shadowColor: 1,
    blush: true,
    outfitColor: 0,
    accessory: 1, // 0 none, 1 bow, 2 crown
  };
}

export function resetNailSalon(s) {
  s.dryerTimer = 0;
  s.nails = Array.from({ length: 5 }, () => ({
    base: false,
    color: '#fde8f0',
    shine: '#ffffff',
    topCoat: false,
    glitter: false,
    sticker: '',
    painted: false,
    dry: false,
  }));
}

function getFingerGeometry(width, height) {
  const cx = width * 0.5;
  const wristY = Math.min(height - 135, height * 0.78);
  const sc = Math.max(0.75, Math.min(1.22, Math.min(width / 920, height / 640)));

  // Natural anatomical proportions & subtle fan for a graceful real hand
  const specs = [
    { name: 'thumb', ox: -98, oy: -48, len: 92, w: 38, tilt: -0.68 },
    { name: 'index', ox: -54, oy: -120, len: 138, w: 32, tilt: -0.14 },
    { name: 'middle', ox: -10, oy: -132, len: 156, w: 33, tilt: -0.02 },
    { name: 'ring', ox: 34, oy: -124, len: 142, w: 31, tilt: 0.11 },
    { name: 'pinky', ox: 74, oy: -104, len: 108, w: 27, tilt: 0.25 },
  ];

  const fingers = specs.map((sp) => {
    const bx = cx + sp.ox * sc;
    const by = wristY + sp.oy * sc;
    const flen = sp.len * sc;
    const fw = sp.w * sc;
    const tipX = bx + Math.sin(sp.tilt) * flen;
    const tipY = by - Math.cos(sp.tilt) * flen;
    const nw = fw * 0.68;
    const nh = fw * 1.05;
    const nx = tipX - Math.sin(sp.tilt) * (nh * 0.42);
    const ny = tipY + Math.cos(sp.tilt) * (nh * 0.42);
    return { ...sp, bx, by, fw, flen, tipX, tipY, nx, ny, nw, nh };
  });

  return { cx, wristY, sc, fingers };
}

export function setupNailInput(canvas, state) {
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener('pointermove', (e) => {
    if (state.mode !== 'nailsalon' || !state.nailsalon) return;
    state.nailsalon.hover = getPos(e);
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'nailsalon' || !state.nailsalon) return;
    audio.unlock();
    const s = state.nailsalon;
    const pt = getPos(e);

    for (const b of s.buttons || []) {
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
        b.action();
        audio.playBounce(620, 0, 'top');
        return;
      }
    }

    if (s.tab === 'nails') {
      const geo = getFingerGeometry(window.innerWidth, window.innerHeight);
      for (let i = 0; i < geo.fingers.length; i++) {
        const f = geo.fingers[i];
        if (Math.hypot(pt.x - f.nx, pt.y - f.ny) < Math.max(f.nw, f.nh) * 1.05) {
          const nail = s.nails[i];
          if (s.tool === 'base') {
            nail.base = true;
            nail.dry = false;
            spawnBurst(state.effects, f.nx, f.ny, '#e0f2fe', 10);
            audio.playBounce(500 + i * 35, 0, 'top');
          } else if (s.tool === 'polish') {
            const p = POLISH_COLORS[s.selectedColor];
            nail.color = p.color;
            nail.shine = p.shine;
            nail.glitter = Boolean(p.glitter);
            nail.painted = true;
            nail.dry = false;
            spawnBurst(state.effects, f.nx, f.ny, p.color, 12);
            audio.playBounce(560 + i * 45, 0, 'top');
          } else if (s.tool === 'top') {
            nail.topCoat = true;
            nail.glitter = true;
            nail.dry = false;
            spawnBurst(state.effects, f.nx, f.ny, '#fef08a', 14);
            audio.playBounce(700 + i * 35, 0, 'top');
          } else if (s.tool === 'glitter') {
            nail.glitter = !nail.glitter;
            spawnBurst(state.effects, f.nx, f.ny, '#fde047', 16);
            audio.playWinner();
          } else if (s.tool === 'sticker') {
            nail.sticker = NAIL_STICKERS[s.selectedSticker].emoji;
            spawnBurst(state.effects, f.nx, f.ny, '#f9a8d4', 10);
            audio.playBounce(740, 0, 'top');
          } else if (s.tool === 'clear') {
            nail.base = false;
            nail.color = '#fde8f0';
            nail.shine = '#ffffff';
            nail.topCoat = false;
            nail.glitter = false;
            nail.sticker = '';
            nail.painted = false;
            nail.dry = false;
            spawnBurst(state.effects, f.nx, f.ny, '#e2e8f0', 8);
          }
          return;
        }
      }
    }
  });
}

export function updateNailSalon(s, effects, dt) {
  if (s && s.dryerTimer > 0) {
    s.dryerTimer -= dt;
    if (s.dryerTimer <= 0) {
      s.dryerTimer = 0;
      for (const n of s.nails) n.dry = true;
      audio.playWinner();
      if (effects) {
        spawnBurst(effects, window.innerWidth * 0.5, window.innerHeight * 0.45, '#e879f9', 26);
      }
    }
  }
}

export function renderNailSalon(ctx, width, height, box, s, effects) {
  s.buttons = [];

  // Bright luxury salon backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#fff7fb');
  bg.addColorStop(0.6, '#fce7f3');
  bg.addColorStop(1, '#f3e8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle top vanity lights
  for (let x = width * 0.14; x <= width * 0.86; x += width * 0.12) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.shadowColor = '#fde68a';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(x, 18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Title + Mode Tabs
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 24px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillStyle = '#be185d';
  ctx.fillText('💅 Ava & Stella’s Salon Studio', width * 0.5, 44);
  ctx.restore();

  const tabY = 68;
  const tabW = 165;
  drawPill(ctx, s, width * 0.5 - tabW - 6, tabY, tabW, 34, '💄 Hair & Makeup', s.tab === 'makeup', '#a855f7', () => {
    s.tab = 'makeup';
  });
  drawPill(ctx, s, width * 0.5 + 6, tabY, tabW, 34, '💅 Paint Nails', s.tab === 'nails', '#ec4899', () => {
    s.tab = 'nails';
  });

  if (s.tab === 'makeup') {
    drawSalonGirl(ctx, width, height, s);
    drawMakeupBar(ctx, width, height, s, effects);
  } else {
    drawRealisticHand(ctx, width, height, s);
    if (s.dryerTimer > 0) {
      const geo = getFingerGeometry(width, height);
      ctx.save();
      const grad = ctx.createRadialGradient(geo.cx, geo.wristY - 120 * geo.sc, 20, geo.cx, geo.wristY - 120 * geo.sc, 210 * geo.sc);
      grad.addColorStop(0, 'rgba(216, 180, 254, 0.55)');
      grad.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(geo.cx, geo.wristY - 120 * geo.sc, 210 * geo.sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b21a8';
      ctx.font = '800 22px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`UV DRYER... ${s.dryerTimer.toFixed(1)}s ✨`, geo.cx, 132);
      ctx.restore();
    } else if (s.nails.some((n) => n.dry)) {
      ctx.save();
      ctx.fillStyle = '#a21caf';
      ctx.font = '800 18px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ All Dry & Glossy! ✨', width * 0.5, 130);
      ctx.restore();
    }
    drawNailBar(ctx, width, height, s, effects);
  }

  // Sparkle particles
  for (let i = 0; i < effects.particles.length; i++) {
    const pt = effects.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.duration);
    ctx.fillStyle = pt.color || '#f472b6';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius || 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating polish brush cursor in nail mode
  if (s.tab === 'nails' && s.hover && s.tool === 'polish') {
    const p = POLISH_COLORS[s.selectedColor];
    ctx.save();
    ctx.translate(s.hover.x, s.hover.y);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3, -28, 6, 20);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(-5, -8, 10, 14, 4);
    ctx.fill();
    ctx.restore();
  }
}

function drawSalonGirl(ctx, width, height, s) {
  const cx = width * 0.5;
  const sc = Math.max(0.7, Math.min(1.12, Math.min(width / 900, height / 620)));
  const headY = height * 0.36;
  const hair = HAIR_COLORS[s.hairColor];
  const lip = LIP_COLORS[s.lipColor];
  const shadow = EYE_SHADOWS[s.shadowColor];
  const outfit = OUTFIT_COLORS[s.outfitColor];
  const style = HAIR_STYLES[s.hairStyle];

  ctx.save();
  ctx.translate(cx, headY);
  ctx.scale(sc, sc);

  // Soft vanity mirror ring behind her
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.strokeStyle = '#f9a8d4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 18, 145, 165, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // BACK HAIR
  ctx.fillStyle = hair.c;
  if (style === 'Long Waves') {
    ctx.beginPath();
    ctx.ellipse(-56, 38, 42, 92, 0.14, 0, Math.PI * 2);
    ctx.ellipse(56, 38, 42, 92, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-68, -28, 136, 130);
  } else if (style === 'Ponytail') {
    ctx.beginPath();
    ctx.ellipse(72, -16, 34, 72, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'Bob Cut') {
    ctx.beginPath();
    ctx.ellipse(0, 10, 86, 86, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'Space Buns') {
    ctx.beginPath();
    ctx.arc(-62, -62, 32, 0, Math.PI * 2);
    ctx.arc(62, -62, 32, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'High Bun') {
    ctx.beginPath();
    ctx.arc(0, -86, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shoulders, arms & salon outfit!
  ctx.fillStyle = s.skinTone;
  ctx.fillRect(-16, 62, 32, 34); // neck

  // Dress / Top body
  ctx.fillStyle = outfit;
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-78, 100);
  ctx.quadraticCurveTo(0, 80, 78, 100);
  ctx.lineTo(96, 210);
  ctx.lineTo(-96, 210);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute waving little hand showing her painted nail color!
  ctx.fillStyle = s.skinTone;
  ctx.beginPath();
  ctx.ellipse(82, 148, 22, 26, 0.25, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const nx = 68 + i * 9;
    const ny = 128 - (i === 1 || i === 2 ? 5 : 0);
    ctx.fillStyle = s.nails[i].color;
    ctx.beginPath();
    ctx.arc(nx, ny, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Face oval with soft warm shading
  const faceGrad = ctx.createRadialGradient(-10, -10, 12, 0, 8, 78);
  faceGrad.addColorStop(0, '#ffe3cb');
  faceGrad.addColorStop(1, s.skinTone);
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = s.skinShadow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 6, 64, 72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy blush cheeks
  if (s.blush) {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-34, 24, 14, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(34, 24, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyeshadow
  ctx.fillStyle = shadow;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.ellipse(-25, -4, 17, 10, -0.08, Math.PI, 0);
  ctx.ellipse(25, -4, 17, 10, 0.08, Math.PI, 0);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Expressive eyes + eyelashes + sparkles
  for (const side of [-1, 1]) {
    const ex = side * 25;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, 0, 13, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(ex, 1, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 2.5, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Eyelashes
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(ex, -1, 13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Eyebrows
    ctx.strokeStyle = hair.c;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ex - 12, -16);
    ctx.quadraticCurveTo(ex, -21, ex + 12, -16);
    ctx.stroke();
  }

  // Cute tiny nose
  ctx.strokeStyle = s.skinShadow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 18, 4, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Glossy Lipstick Smile
  ctx.fillStyle = lip;
  ctx.beginPath();
  ctx.moveTo(-18, 38);
  ctx.quadraticCurveTo(-8, 32, 0, 35);
  ctx.quadraticCurveTo(8, 32, 18, 38);
  ctx.quadraticCurveTo(0, 56, -18, 38);
  ctx.closePath();
  ctx.fill();

  // Front hair bangs + glossy shine highlight
  ctx.fillStyle = hair.c;
  ctx.beginPath();
  ctx.arc(0, -14, 68, Math.PI * 0.96, Math.PI * 2.04);
  ctx.quadraticCurveTo(22, -26, 0, -40);
  ctx.quadraticCurveTo(-26, -24, -68, -6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = hair.hi;
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(0, -14, 52, Math.PI * 1.2, Math.PI * 1.75);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Hair Accessory (Bow / Crown)
  if (s.accessory === 1) {
    ctx.font = '42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎀', -32, -64);
  } else if (s.accessory === 2) {
    ctx.font = '44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑', 0, -68);
  }

  ctx.restore();
}

function drawRealisticHand(ctx, width, height, s) {
  const geo = getFingerGeometry(width, height);

  // Soft blush spa pillow beneath wrist
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#f9a8d4';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(219, 39, 119, 0.16)';
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.roundRect(geo.cx - 190 * geo.sc, geo.wristY - 26 * geo.sc, 380 * geo.sc, 66 * geo.sc, 32 * geo.sc);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Wrist & natural tapered palm
  ctx.save();
  const palmGrad = ctx.createLinearGradient(geo.cx - 90 * geo.sc, geo.wristY - 120 * geo.sc, geo.cx + 90 * geo.sc, geo.wristY);
  palmGrad.addColorStop(0, '#ffe3cb');
  palmGrad.addColorStop(0.65, s.skinTone);
  palmGrad.addColorStop(1, s.skinShadow);
  ctx.fillStyle = palmGrad;
  ctx.strokeStyle = s.skinShadow;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(geo.cx - 56 * geo.sc, geo.wristY + 12 * geo.sc);
  ctx.quadraticCurveTo(geo.cx - 102 * geo.sc, geo.wristY - 58 * geo.sc, geo.cx - 72 * geo.sc, geo.wristY - 126 * geo.sc);
  ctx.quadraticCurveTo(geo.cx, geo.wristY - 152 * geo.sc, geo.cx + 88 * geo.sc, geo.wristY - 108 * geo.sc);
  ctx.quadraticCurveTo(geo.cx + 96 * geo.sc, geo.wristY - 40 * geo.sc, geo.cx + 56 * geo.sc, geo.wristY + 12 * geo.sc);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 5 Tapered Fingers with realistic almond fingernails!
  geo.fingers.forEach((f, idx) => {
    const nail = s.nails[idx];
    ctx.save();
    ctx.translate(f.bx, f.by);
    ctx.rotate(f.tilt);

    const fGrad = ctx.createLinearGradient(-f.fw * 0.5, 0, f.fw * 0.5, 0);
    fGrad.addColorStop(0, s.skinShadow);
    fGrad.addColorStop(0.35, '#ffe3cb');
    fGrad.addColorStop(0.8, s.skinTone);
    fGrad.addColorStop(1, s.skinShadow);

    ctx.fillStyle = fGrad;
    ctx.strokeStyle = s.skinShadow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-f.fw * 0.54, 14);
    ctx.quadraticCurveTo(-f.fw * 0.46, -f.flen * 0.6, -f.fw * 0.36, -f.flen + 12);
    ctx.quadraticCurveTo(0, -f.flen - 10, f.fw * 0.36, -f.flen + 12);
    ctx.quadraticCurveTo(f.fw * 0.46, -f.flen * 0.6, f.fw * 0.54, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle joint creases
    ctx.strokeStyle = 'rgba(180, 110, 70, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-f.fw * 0.24, -f.flen * 0.38);
    ctx.lineTo(f.fw * 0.24, -f.flen * 0.38);
    ctx.moveTo(-f.fw * 0.22, -f.flen * 0.64);
    ctx.lineTo(f.fw * 0.22, -f.flen * 0.64);
    ctx.stroke();

    // Almond-shaped glossy fingernail!
    const nw = f.nw;
    const nh = f.nh;
    const nTop = -f.flen - 6;
    ctx.fillStyle = nail.color;
    ctx.strokeStyle = nail.painted ? 'rgba(0,0,0,0.2)' : '#e2b4b4';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-nw * 0.45, nTop + nh * 0.72);
    ctx.quadraticCurveTo(-nw * 0.52, nTop + nh * 0.1, 0, nTop);
    ctx.quadraticCurveTo(nw * 0.52, nTop + nh * 0.1, nw * 0.45, nTop + nh * 0.72);
    ctx.quadraticCurveTo(0, nTop + nh, -nw * 0.45, nTop + nh * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gloss reflection curve
    ctx.fillStyle = nail.shine;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.ellipse(-nw * 0.16, nTop + nh * 0.38, nw * 0.12, nh * 0.26, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Glitter dots
    if (nail.glitter) {
      ctx.fillStyle = '#fef08a';
      [[-0.2, 0.28], [0.16, 0.32], [-0.08, 0.56], [0.18, 0.68], [-0.2, 0.7]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx * nw, nTop + dy * nh, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Sticker
    if (nail.sticker) {
      ctx.font = `${Math.round(nw * 0.76)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nail.sticker, 0, nTop + nh * 0.52);
    }

    ctx.restore();
  });
  ctx.restore();
}

function drawMakeupBar(ctx, width, height, s, effects) {
  const shelfY = height - 96;
  const maxW = Math.min(920, width * 0.96);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.strokeStyle = '#f9a8d4';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - maxW * 0.5, shelfY, maxW, 78, 22);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const items = [
    {
      label: `Hair: ${HAIR_STYLES[s.hairStyle]}`,
      color: '#a855f7',
      action: () => {
        s.hairStyle = (s.hairStyle + 1) % HAIR_STYLES.length;
        spawnBurst(effects, width * 0.5, height * 0.3, '#f9a8d4', 10);
      },
    },
    {
      label: `Color: ${HAIR_COLORS[s.hairColor].name}`,
      color: HAIR_COLORS[s.hairColor].c,
      action: () => {
        s.hairColor = (s.hairColor + 1) % HAIR_COLORS.length;
      },
    },
    {
      label: '💋 Lipstick',
      color: LIP_COLORS[s.lipColor],
      action: () => {
        s.lipColor = (s.lipColor + 1) % LIP_COLORS.length;
      },
    },
    {
      label: '✨ Eyeshadow',
      color: EYE_SHADOWS[s.shadowColor],
      action: () => {
        s.shadowColor = (s.shadowColor + 1) % EYE_SHADOWS.length;
      },
    },
    {
      label: s.accessory === 1 ? '🎀 Bow' : s.accessory === 2 ? '👑 Crown' : 'No Hat',
      color: '#ec4899',
      action: () => {
        s.accessory = (s.accessory + 1) % 3;
      },
    },
    {
      label: '👗 Outfit',
      color: OUTFIT_COLORS[s.outfitColor],
      action: () => {
        s.outfitColor = (s.outfitColor + 1) % OUTFIT_COLORS.length;
      },
    },
  ];
  const gap = 8;
  const bw = Math.min(138, (maxW - 28 - gap * (items.length - 1)) / items.length);
  let bx = width * 0.5 - (items.length * bw + (items.length - 1) * gap) * 0.5;
  for (const it of items) {
    drawPill(ctx, s, bx, shelfY + 20, bw, 38, it.label, false, it.color, it.action);
    bx += bw + gap;
  }
}

function drawNailBar(ctx, width, height, s, effects) {
  const shelfY = height - 118;
  const maxW = Math.min(920, width * 0.96);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.strokeStyle = '#f9a8d4';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - maxW * 0.5, shelfY, maxW, 104, 22);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const bCount = POLISH_COLORS.length;
  const gap = 8;
  const bw = Math.min(44, (maxW - 40 - gap * (bCount - 1)) / bCount);
  let bx = width * 0.5 - (bCount * bw + (bCount - 1) * gap) * 0.5;
  const by = shelfY + 12;

  POLISH_COLORS.forEach((p, idx) => {
    const active = s.tool === 'polish' && s.selectedColor === idx;
    const lift = active ? -8 : 0;
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx + bw * 0.3, by + lift, bw * 0.4, 14);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = active ? '#be185d' : 'rgba(15,23,42,0.25)';
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by + 12 + lift, bw, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(bx + 6, by + 17 + lift, 5, 18);
    ctx.restore();
    s.buttons.push({
      x: bx,
      y: by - 10,
      w: bw,
      h: 56,
      action: () => {
        s.selectedColor = idx;
        s.tool = 'polish';
      },
    });
    bx += bw + gap;
  });

  const toolY = shelfY + 60;
  const toolDefs = [
    { label: '1. Base', active: s.tool === 'base', color: '#38bdf8', action: () => { s.tool = 'base'; } },
    { label: '2. Color', active: s.tool === 'polish', color: POLISH_COLORS[s.selectedColor].color, action: () => { s.tool = 'polish'; } },
    { label: '3. Top Coat', active: s.tool === 'top', color: '#a855f7', action: () => { s.tool = 'top'; } },
    {
      label: `Sticker ${NAIL_STICKERS[s.selectedSticker].emoji}`,
      active: s.tool === 'sticker',
      color: '#ec4899',
      action: () => {
        if (s.tool === 'sticker') s.selectedSticker = (s.selectedSticker % (NAIL_STICKERS.length - 1)) + 1;
        s.tool = 'sticker';
      },
    },
    {
      label: '4. UV Dryer',
      active: s.dryerTimer > 0,
      color: '#c026d3',
      action: () => {
        s.dryerTimer = 3.0;
        audio.playShockwave?.();
      },
    },
    {
      label: '💅 Paint All',
      active: false,
      color: POLISH_COLORS[s.selectedColor].color,
      action: () => {
        const p = POLISH_COLORS[s.selectedColor];
        s.nails.forEach((n) => {
          n.base = true;
          n.color = p.color;
          n.shine = p.shine;
          n.topCoat = true;
          n.glitter = Boolean(p.glitter);
          n.painted = true;
          n.dry = false;
        });
        spawnBurst(effects, width * 0.5, height * 0.45, p.color, 26);
        audio.playWinner();
      },
    },
    { label: '🧼 Clear', active: s.tool === 'clear', color: '#94a3b8', action: () => { s.tool = 'clear'; } },
  ];
  const tw = Math.min(112, (maxW - 84) / toolDefs.length);
  let tx = width * 0.5 - (toolDefs.length * tw + (toolDefs.length - 1) * 8) * 0.5;
  for (const td of toolDefs) {
    drawPill(ctx, s, tx, toolY, tw, 34, td.label, td.active, td.color, td.action);
    tx += tw + 8;
  }
}

function drawPill(ctx, s, x, y, w, h, label, active, accent, action) {
  ctx.save();
  ctx.fillStyle = active ? accent : '#ffffff';
  ctx.strokeStyle = accent;
  ctx.lineWidth = active ? 3 : 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = active ? '#ffffff' : '#831843';
  ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.5, y + h * 0.5);
  ctx.restore();
  s.buttons.push({ x, y, w, h, action });
}
