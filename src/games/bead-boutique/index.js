import './style.css';
import hawaiiBg from './hawaii-sunset.jpg';
import dinoBg from './dino-mountains.jpg';

export const meta = {
  id: 'bead-boutique',
  name: "Ava & Archie's Rainbow Bead Boutique",
  icon: '📿',
  blurb: 'Pick yarn or beaded bracelets, add beads, tiny stickers, charms, and try it on!',
  accent: '#f472b6',
  authors: ['Ava', 'Archie'],
  category: 'studios',
  order: 12,
};

const STRINGS = [
  { id: 'pink', label: 'Pink Cord', color: '#f472b6', accent: '#fbcfe8' },
  { id: 'gold', label: 'Gold Wire', color: '#eab308', accent: '#fef08a' },
  { id: 'silver', label: 'Silver', color: '#94a3b8', accent: '#e2e8f0' },
  { id: 'rainbow', label: 'Rainbow', color: 'rainbow', accent: '#ffffff' },
  { id: 'lavender', label: 'Lavender', color: '#a855f7', accent: '#e9d5ff' },
  { id: 'mint', label: 'Mint', color: '#34d399', accent: '#a7f3d0' },
  { id: 'coral', label: 'Coral', color: '#fb7185', accent: '#fecdd3' },
  { id: 'sky', label: 'Sky Blue', color: '#38bdf8', accent: '#bae6fd' },
  { id: 'sunny', label: 'Sunny', color: '#facc15', accent: '#fef9c3' },
];

const ARCHIE_STRINGS = [
  { id: 'black', label: 'Jet Black', color: '#111827', accent: '#4b5563' },
  { id: 'charcoal', label: 'Slate', color: '#475569', accent: '#94a3b8' },
  { id: 'sky', label: 'Sky Blue', color: '#38bdf8', accent: '#bae6fd' },
  { id: 'ocean', label: 'Ocean', color: '#0284c7', accent: '#7dd3fc' },
  { id: 'navy', label: 'Deep Blue', color: '#1e3a8a', accent: '#60a5fa' },
  { id: 'lime', label: 'Neon Green', color: '#84cc16', accent: '#d9f99d' },
  { id: 'emerald', label: 'Green', color: '#10b981', accent: '#6ee7b7' },
  { id: 'forest', label: 'Forest', color: '#15803d', accent: '#4ade80' },
  { id: 'silver', label: 'Silver', color: '#94a3b8', accent: '#e2e8f0' },
  { id: 'red', label: 'Lava Red', color: '#ef4444', accent: '#fca5a5' },
];

const ALL_STRINGS = [
  ...STRINGS,
  ...ARCHIE_STRINGS.filter((a) => !STRINGS.some((s) => s.id === a.id)),
];

const BEAD_COLORS = [
  // Pinks & Reds (light → dark)
  { id: 'blush', label: 'Baby Pink', color: '#fbcfe8' },
  { id: 'hotpink', label: 'Pink', color: '#f472b6' },
  { id: 'berry', label: 'Hot Pink', color: '#db2777' },
  { id: 'darkpink', label: 'Dark Pink', color: '#9d174d' },
  { id: 'softcoral', label: 'Light Coral', color: '#fecdd3' },
  { id: 'rose', label: 'Coral', color: '#fb7185' },
  { id: 'red', label: 'Red', color: '#ef4444' },
  { id: 'darkred', label: 'Dark Red', color: '#991b1b' },
  // Oranges & Yellows (light → dark)
  { id: 'peach', label: 'Light Peach', color: '#fed7aa' },
  { id: 'orange', label: 'Orange', color: '#fb923c' },
  { id: 'darkorange', label: 'Dark Orange', color: '#c2410c' },
  { id: 'cream', label: 'Butter', color: '#fef9c3' },
  { id: 'yellow', label: 'Yellow', color: '#facc15' },
  { id: 'gold', label: 'Dark Gold', color: '#a16207' },
  // Greens (light → dark)
  { id: 'lightmint', label: 'Light Mint', color: '#bbf7d0' },
  { id: 'mint', label: 'Mint', color: '#34d399' },
  { id: 'green', label: 'Green', color: '#22c55e' },
  { id: 'darkgreen', label: 'Dark Green', color: '#14532d' },
  // Blues (light → dark)
  { id: 'lightaqua', label: 'Light Aqua', color: '#ccfbf1' },
  { id: 'teal', label: 'Aqua', color: '#2dd4bf' },
  { id: 'darkteal', label: 'Dark Teal', color: '#115e59' },
  { id: 'lightblue', label: 'Light Blue', color: '#bae6fd' },
  { id: 'sky', label: 'Sky Blue', color: '#38bdf8' },
  { id: 'blue', label: 'Blue', color: '#2563eb' },
  { id: 'darkblue', label: 'Dark Blue', color: '#1e3a8a' },
  // Purples (light → dark)
  { id: 'lightpurple', label: 'Light Purple', color: '#e9d5ff' },
  { id: 'lavender', label: 'Purple', color: '#a855f7' },
  { id: 'darkpurple', label: 'Dark Purple', color: '#581c87' },
  // Neutrals
  { id: 'pearl', label: 'Pearl', color: '#fdf2f8' },
  { id: 'silver', label: 'Silver', color: '#94a3b8' },
  { id: 'black', label: 'Black', color: '#111827' },
];

const ARCHIE_BEAD_COLORS = [
  // Neutrals
  { id: 'white', label: 'White', color: '#f8fafc' },
  { id: 'silver', label: 'Silver', color: '#94a3b8' },
  { id: 'charcoal', label: 'Dark Gray', color: '#374151' },
  { id: 'black', label: 'Jet Black', color: '#111827' },
  // Blues (light → dark)
  { id: 'lightblue', label: 'Light Blue', color: '#bae6fd' },
  { id: 'sky', label: 'Sky Blue', color: '#38bdf8' },
  { id: 'cobalt', label: 'Blue', color: '#2563eb' },
  { id: 'navy', label: 'Dark Blue', color: '#1e3a8a' },
  // Greens (light → dark)
  { id: 'lightgreen', label: 'Light Green', color: '#bbf7d0' },
  { id: 'lime', label: 'Neon Green', color: '#84cc16' },
  { id: 'green', label: 'Green', color: '#22c55e' },
  { id: 'forest', label: 'Dark Green', color: '#14532d' },
  { id: 'teal', label: 'Teal', color: '#0d9488' },
  // Purples (light → dark)
  { id: 'lightpurple', label: 'Light Purple', color: '#e9d5ff' },
  { id: 'purple', label: 'Purple', color: '#9333ea' },
  { id: 'darkpurple', label: 'Dark Purple', color: '#4c1d95' },
  // Fire colors (light → dark)
  { id: 'yellow', label: 'Yellow', color: '#facc15' },
  { id: 'orange', label: 'Blaze', color: '#f97316' },
  { id: 'darkorange', label: 'Dark Orange', color: '#9a3412' },
  { id: 'red', label: 'Red', color: '#ef4444' },
  { id: 'darkred', label: 'Dark Red', color: '#7f1d1d' },
];

const BEAD_SHAPES = [
  { id: 'round', label: 'Round', icon: '⚪' },
  { id: 'heart', label: 'Heart', icon: '💗' },
  { id: 'star', label: 'Star', icon: '⭐' },
  { id: 'diamond', label: 'Gem', icon: '💎' },
];

const ARCHIE_BEAD_SHAPES = [
  { id: 'round', label: 'Round', icon: '⚫' },
  { id: 'cube', label: 'Block', icon: '🟦' },
  { id: 'diamond', label: 'Gem', icon: '🔷' },
  { id: 'star', label: 'Star', icon: '⭐' },
];

const STICKERS = [
  { id: 'heart', label: 'Heart', emoji: '❤️' },
  { id: 'star', label: 'Star', emoji: '⭐' },
  { id: 'rainbow', label: 'Rainbow', emoji: '🌈' },
  { id: 'butterfly', label: 'Flutter', emoji: '🦋' },
  { id: 'flower', label: 'Flower', emoji: '🌸' },
  { id: 'sparkle', label: 'Sparkle', emoji: '✨' },
  { id: 'unicorn', label: 'Unicorn', emoji: '🦄' },
  { id: 'bow', label: 'Bow', emoji: '🎀' },
  { id: 'crown', label: 'Crown', emoji: '👑' },
  { id: 'smile', label: 'Smile', emoji: '😊' },
];

const ARCHIE_STICKERS = [
  { id: 'dino', label: 'Dino', emoji: '🦕' },
  { id: 'trex', label: 'T-Rex', emoji: '🦖' },
  { id: 'yoyo', label: 'Kendama', emoji: '🪀' },
  { id: 'hero', label: 'Hero', emoji: '🦸' },
  { id: 'bolt', label: 'Zap', emoji: '⚡' },
  { id: 'lego', label: 'LEGO', emoji: '🧱' },
  { id: 'rocket', label: 'Rocket', emoji: '🚀' },
  { id: 'car', label: 'Car', emoji: '🏎️' },
  { id: 'shark', label: 'Shark', emoji: '🦈' },
  { id: 'volcano', label: 'Volcano', emoji: '🌋' },
];

const ALL_STICKERS = [
  ...STICKERS,
  ...ARCHIE_STICKERS.filter((a) => !STICKERS.some((s) => s.id === a.id)),
];

const CHARMS = [
  { id: 'none', label: 'None', emoji: '🚫' },
  { id: 'heart', label: 'Heart', emoji: '💖' },
  { id: 'star', label: 'Star', emoji: '🌟' },
  { id: 'rainbow', label: 'Rainbow', emoji: '🌈' },
  { id: 'unicorn', label: 'Unicorn', emoji: '🦄' },
  { id: 'bow', label: 'Bow', emoji: '🎀' },
  { id: 'flower', label: 'Flower', emoji: '🌸' },
  { id: 'crown', label: 'Crown', emoji: '👑' },
  { id: 'butterfly', label: 'Butterfly', emoji: '🦋' },
  { id: 'moon', label: 'Moon', emoji: '🌙' },
];

const ARCHIE_CHARMS = [
  { id: 'none', label: 'None', emoji: '🚫' },
  { id: 'trex', label: 'T-Rex', emoji: '🦖' },
  { id: 'dino', label: 'Dino', emoji: '🦕' },
  { id: 'yoyo', label: 'Yo-Yo', emoji: '🪀' },
  { id: 'hero', label: 'Hero', emoji: '🦸' },
  { id: 'lego', label: 'LEGO', emoji: '🧱' },
  { id: 'rocket', label: 'Rocket', emoji: '🚀' },
  { id: 'car', label: 'Race Car', emoji: '🏎️' },
  { id: 'soccer', label: 'Soccer', emoji: '⚽' },
  { id: 'shark', label: 'Shark', emoji: '🦈' },
  { id: 'volcano', label: 'Volcano', emoji: '🌋' },
];

const ALL_CHARMS = [
  ...CHARMS,
  ...ARCHIE_CHARMS.filter((a) => !CHARMS.some((c) => c.id === a.id)),
];

const SKIN_TONES = [
  { id: 't1', color: '#fce3cf' },
  { id: 't2', color: '#f3cfa9' },
  { id: 't3', color: '#e0ab7b' },
  { id: 't4', color: '#b97c52' },
  { id: 't5', color: '#8a5636' },
];

const SLEEVE_COLORS = [
  { id: 'pink', color: '#f472b6' },
  { id: 'lavender', color: '#c084fc' },
  { id: 'mint', color: '#34d399' },
  { id: 'sky', color: '#38bdf8' },
  { id: 'sunny', color: '#facc15' },
  { id: 'rainbow', color: 'url(#bbRainbowGrad)' },
];

function playTone(audio, freq, duration = 0.08, type = 'sine', volume = 0.14) {
  try {
    if (!audio || typeof audio.beep !== 'function') return;
    audio.unlock?.();
    audio.beep({ freq, duration, type, volume });
  } catch {
    // Ignore audio errors if muted or unsupported
  }
}

const BEAD_SIZES = [
  { id: 'sm', label: 'Small', scale: 0.78, icon: '•' },
  { id: 'md', label: 'Medium', scale: 1.0, icon: '●' },
  { id: 'lg', label: 'Big', scale: 1.24, icon: '⬤' },
];

const AVA_INSPIRATIONS = [
  '🌅 Sunset Surfer: coral, peach, sky blue & rainbow charm!',
  '🦄 Cotton Candy: pink, lilac & pearl hearts with unicorn stickers!',
  '🌊 Ocean Breeze: aqua, sky blue & star beads with a moon charm!',
  '🌸 Flower Power: pink & yellow beads with bow and flower stickers!',
  '🎀 Berry Sweet: hot pink, dark pink & pearl gems with a bow charm!',
  '🌈 Starlight Twist: braided rainbow yarn with sparkle stickers!',
  '👑 Royal Garden: light purple, dark purple & gold beads with a crown!',
  '🦋 Butterfly Kiss: mint, sky blue & baby pink hearts with butterflies!',
  '🍍 Tropical Punch: coral, orange & yellow beads with a star charm!',
  '💖 Valentine Glow: red, baby pink & white hearts with heart stickers!',
  '🌙 Dreamy Night: dark blue, light purple & pearl stars with a moon!',
  '🍬 Pastel Pop: mint, lilac, peach & butter beads with smile stickers!',
];

const ARCHIE_INSPIRATIONS = [
  '🦖 Dino Explorer: green, lime & black blocks with a T-Rex charm!',
  '🚀 Rocket Night: navy, sky blue & silver gems with a rocket charm!',
  '🌋 Lava Volcano: red, blaze orange & black beads with a volcano!',
  '🪀 Trick Master: sky blue, white & green beads with a kendama charm!',
  '🦈 Shark Wave: ocean blue, dark blue & silver beads with a shark!',
  '⚡ Thunder Bolt: yellow, black & dark gray blocks with zap stickers!',
  '🧱 Brick Builder: red, blue, yellow & green blocks with LEGO stickers!',
  '🏎️ Turbo Racer: dark red, black & silver gems with a race car charm!',
  '⚽ Goal Champion: green, white & black rounds with a soccer charm!',
  '🦸 Hero Shield: blue, red & gold beads with hero stickers!',
  '🌲 Forest Quest: dark green, lime & gray blocks with dino stickers!',
  '🌙 Midnight Dino: dark purple, navy & neon green with T-Rex stickers!',
];

function getUniqueDailyInspiration(profile) {
  const list = profile === 'archie' ? ARCHIE_INSPIRATIONS : AVA_INSPIRATIONS;
  const today = new Date().toISOString().slice(0, 10);
  const key = `bb_inspired_${profile}_${today}`;
  let used = [];
  try {
    used = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(used)) used = [];
  } catch {
    used = [];
  }
  const available = list.map((_, idx) => idx).filter((idx) => !used.includes(idx));
  let chosenIdx;
  if (available.length > 0) {
    chosenIdx = available[Math.floor(Math.random() * available.length)];
    used.push(chosenIdx);
    try {
      localStorage.setItem(key, JSON.stringify(used));
    } catch {
      // ignore storage errors
    }
    return list[chosenIdx];
  }
  // If every curated idea was already shown today, generate a brand-new combo!
  const colors = profile === 'archie' ? ARCHIE_BEAD_COLORS : BEAD_COLORS;
  const charms = (profile === 'archie' ? ARCHIE_CHARMS : CHARMS).filter((c) => c.id !== 'none');
  const c1 = colors[Math.floor(Math.random() * colors.length)].label;
  const c2 = colors[Math.floor(Math.random() * colors.length)].label;
  const c3 = colors[Math.floor(Math.random() * colors.length)].label;
  const ch = charms[Math.floor(Math.random() * charms.length)];
  return `✨ Fresh Idea: ${c1}, ${c2} & ${c3} with a ${ch.emoji} ${ch.label} charm!`;
}

const CHAR_HAIR_COLORS = [
  { id: 'brown', label: 'Brown', color: '#6b4226' },
  { id: 'blonde', label: 'Blonde', color: '#eab308' },
  { id: 'black', label: 'Black', color: '#1f2937' },
  { id: 'red', label: 'Auburn', color: '#b45309' },
  { id: 'pink', label: 'Pink', color: '#ec4899' },
  { id: 'blue', label: 'Blue', color: '#2563eb' },
];

const CHAR_OUTFITS = [
  { id: 'pink', label: 'Pink', color: '#f472b6' },
  { id: 'purple', label: 'Purple', color: '#a855f7' },
  { id: 'sky', label: 'Sky', color: '#38bdf8' },
  { id: 'mint', label: 'Mint', color: '#34d399' },
  { id: 'yellow', label: 'Sunny', color: '#facc15' },
  { id: 'red', label: 'Red', color: '#ef4444' },
  { id: 'black', label: 'Black', color: '#111827' },
];

const CHAR_ACCESSORIES = [
  { id: 'none', label: 'None', icon: '🚫' },
  { id: 'shades', label: 'Shades', icon: '🕶️' },
  { id: 'hat', label: 'Sun Hat', icon: '👒' },
  { id: 'crown', label: 'Crown', icon: '👑' },
  { id: 'bow', label: 'Bow', icon: '🎀' },
];

const SAVED_STORAGE_KEY = 'bb_saved_bracelets_v1';

function loadSavedBracelets() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function storeSavedBracelets(list) {
  try {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function defaultState() {
  return {
    profile: 'ava', // 'ava' | 'archie'
    category: 'beaded', // 'beaded' | 'yarn'
    step: 'build', // 'build' | 'tryon'
    trayTab: 'colors', // 'string' | 'colors' | 'shapes' | 'stickers' | 'charms' | 'character'
    tool: 'add', // 'add' | 'pliers' | 'sticker'
    stringId: 'pink',
    yarnAccentId: 'lavender',
    yarnTwist3Id: 'sky',
    activeTwistSlot: 1, // 1 | 2 | 3
    beadColor: '#f472b6',
    beadShape: 'round',
    beadSize: 'md',
    selectedSticker: 'heart',
    charmId: 'rainbow',
    charmSticker: null,
    skinColor: '#f3cfa9',
    sleeveColor: '#f472b6',
    charSkin: '#f3cfa9',
    charHair: '#6b4226',
    charOutfit: '#f472b6',
    charAcc: 'shades',
    saved: loadSavedBracelets(),
    beads: [
      { id: 1, color: '#f472b6', shape: 'round', sticker: 'heart' },
      { id: 2, color: '#facc15', shape: 'star', sticker: null },
      { id: 3, color: '#38bdf8', shape: 'round', sticker: 'rainbow' },
      { id: 4, color: '#34d399', shape: 'round', sticker: 'butterfly' },
      { id: 5, color: '#c084fc', shape: 'heart', sticker: null },
      { id: 6, color: '#fb923c', shape: 'round', sticker: 'star' },
      { id: 7, color: '#fdf2f8', shape: 'diamond', sticker: null },
    ],
    nextBeadId: 8,
    toast: '',
    toastTimer: 0,
  };
}

const SVG_NS = ['http', '://www.w3.org/2000/svg'].join('');

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

  function createRainbowDefs(svg) {
    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: 'bbRainbowGrad', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    const stops = [
      ['0%', '#fb7185'],
      ['22%', '#fb923c'],
      ['44%', '#facc15'],
      ['64%', '#34d399'],
      ['82%', '#38bdf8'],
      ['100%', '#c084fc'],
    ];
    for (const [offset, color] of stops) {
      grad.appendChild(svgEl('stop', { offset, 'stop-color': color }));
    }
    defs.appendChild(grad);
    svg.appendChild(defs);
  }

function drawBeadNode(bead, cx, cy, size, onClick) {
  const g = svgEl('g', { class: 'bb-bead-hit' });
  const r = size / 2;

  if (bead.shape === 'heart') {
    const path = svgEl('path', {
      d: `M ${cx} ${cy + r * 0.85} C ${cx - r * 1.15} ${cy + r * 0.1}, ${cx - r * 1.05} ${cy - r * 0.95}, ${cx} ${cy - r * 0.3} C ${cx + r * 1.05} ${cy - r * 0.95}, ${cx + r * 1.15} ${cy + r * 0.1}, ${cx} ${cy + r * 0.85} Z`,
      fill: bead.color,
      stroke: 'rgba(255,255,255,0.9)',
      'stroke-width': 2.2,
    });
    g.appendChild(path);
  } else if (bead.shape === 'star') {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 1.12 : r * 0.52;
      pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
    }
    g.appendChild(svgEl('polygon', {
      points: pts.join(' '),
      fill: bead.color,
      stroke: 'rgba(255,255,255,0.92)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }));
  } else if (bead.shape === 'cube') {
    g.appendChild(svgEl('rect', {
      x: cx - r * 0.9,
      y: cy - r * 0.9,
      width: r * 1.8,
      height: r * 1.8,
      rx: r * 0.32,
      fill: bead.color,
      stroke: 'rgba(255,255,255,0.9)',
      'stroke-width': 2.2,
    }));
  } else if (bead.shape === 'diamond') {
    const pts = [
      `${cx},${cy - r * 1.05}`,
      `${cx + r * 0.95},${cy}`,
      `${cx},${cy + r * 1.05}`,
      `${cx - r * 0.95},${cy}`,
    ].join(' ');
    g.appendChild(svgEl('polygon', {
      points: pts,
      fill: bead.color,
      stroke: 'rgba(255,255,255,0.92)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }));
  } else {
    g.appendChild(svgEl('circle', {
      cx,
      cy,
      r,
      fill: bead.color,
      stroke: 'rgba(255,255,255,0.92)',
      'stroke-width': 2.2,
    }));
  }

  // Gloss highlight
  g.appendChild(svgEl('ellipse', {
    cx: cx - r * 0.28,
    cy: cy - r * 0.28,
    rx: r * 0.26,
    ry: r * 0.16,
    fill: 'rgba(255,255,255,0.62)',
    transform: `rotate(-30 ${cx - r * 0.28} ${cy - r * 0.28})`,
  }));

  if (bead.sticker) {
    const st = ALL_STICKERS.find((s) => s.id === bead.sticker);
    if (st) {
      const txt = svgEl('text', {
        x: cx,
        y: cy + 5.5,
        'text-anchor': 'middle',
        'font-size': Math.round(size * 0.56),
        'pointer-events': 'none',
      });
      txt.textContent = st.emoji;
      g.appendChild(txt);
    }
  }

  if (onClick) {
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick(bead);
    });
  }
  return g;
}

function getYarnTwist3(state) {
  const s = ALL_STRINGS.find((item) => item.id === state.yarnTwist3Id) || ALL_STRINGS[7];
  return s.color === 'rainbow' ? 'url(#bbRainbowGrad)' : s.color;
}

function getStringStroke(state) {
  const s = ALL_STRINGS.find((item) => item.id === state.stringId) || ALL_STRINGS[0];
  return s.color === 'rainbow' ? 'url(#bbRainbowGrad)' : s.color;
}

function getYarnAccent(state) {
  const s = ALL_STRINGS.find((item) => item.id === state.yarnAccentId) || ALL_STRINGS[4];
  return s.color === 'rainbow' ? 'url(#bbRainbowGrad)' : s.color;
}

export function mount(ctx) {
  let state = defaultState();
  const sparkles = [];
  let width = ctx.width;
  let height = ctx.height;

  const root = document.createElement('div');
  root.className = 'bb-root';
  ctx.container.appendChild(root);

  // Visible floating pliers tool that follows the pointer in Pliers mode
  const pliersEl = document.createElement('div');
  pliersEl.className = 'bb-pliers-cursor';
  pliersEl.style.display = 'none';
  const pliersSvg = svgEl('svg', { viewBox: '0 0 64 64', width: '64', height: '64' });
  // Silver metal jaws
  pliersSvg.appendChild(svgEl('path', {
    d: 'M 10 8 Q 20 18 28 28 L 22 32 Q 14 22 6 12 Z',
    fill: '#e2e8f0',
    stroke: '#475569',
    'stroke-width': 2.2,
    'stroke-linejoin': 'round',
  }));
  pliersSvg.appendChild(svgEl('path', {
    d: 'M 24 4 Q 26 16 30 26 L 23 28 Q 18 18 18 6 Z',
    fill: '#cbd5e1',
    stroke: '#475569',
    'stroke-width': 2.2,
    'stroke-linejoin': 'round',
  }));
  // Pivot screw
  pliersSvg.appendChild(svgEl('circle', { cx: 26, cy: 29, r: 5.5, fill: '#94a3b8', stroke: '#334155', 'stroke-width': 2 }));
  // Colorful grip handles
  pliersSvg.appendChild(svgEl('path', {
    d: 'M 29 31 Q 44 40 56 54 L 49 58 Q 37 46 24 35 Z',
    fill: '#ec4899',
    stroke: '#831843',
    'stroke-width': 2.2,
    'stroke-linejoin': 'round',
  }));
  pliersSvg.appendChild(svgEl('path', {
    d: 'M 23 33 Q 26 48 30 58 L 22 59 Q 18 48 18 33 Z',
    fill: '#f472b6',
    stroke: '#831843',
    'stroke-width': 2.2,
    'stroke-linejoin': 'round',
  }));
  pliersEl.appendChild(pliersSvg);
  ctx.container.appendChild(pliersEl);

  window.addEventListener('pointermove', (e) => {
    pliersEl.style.left = `${e.clientX}px`;
    pliersEl.style.top = `${e.clientY}px`;
  }, { signal: ctx.signal });

  window.addEventListener('pointerdown', () => {
    if (state.tool === 'pliers') {
      pliersEl.classList.add('is-snip');
      setTimeout(() => pliersEl.classList.remove('is-snip'), 120);
    }
  }, { signal: ctx.signal });

  function spawnSparkles(x, y, count = 12, colors = ['#f472b6', '#facc15', '#38bdf8', '#c084fc', '#34d399']) {
    for (let i = 0; i < count; i++) {
      if (sparkles.length > 140) sparkles.shift();
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 60 + Math.random() * 140;
      sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.6 + Math.random() * 0.45,
        maxLife: 0.6 + Math.random() * 0.45,
        size: 3 + Math.random() * 5,
        color: colors[i % colors.length],
      });
    }
  }

  function showToast(msg) {
    state.toast = msg;
    state.toastTimer = 2.0;
    const toastEl = root.querySelector('.bb-toast');
    if (toastEl) {
      toastEl.textContent = msg;
      toastEl.classList.add('is-show');
    }
  }

  function burstAtEvent(event, count = 10) {
    const rect = ctx.canvas.getBoundingClientRect();
    const x = event ? event.clientX - rect.left : width / 2;
    const y = event ? event.clientY - rect.top : height / 2;
    spawnSparkles(x, y, count);
  }

  function addBead(event) {
    state.beads.push({
      id: state.nextBeadId++,
      color: state.beadColor,
      shape: state.beadShape,
      size: state.beadSize || 'md',
      sticker: null,
    });
    playTone(ctx.audio, 520 + Math.min(state.beads.length, 30) * 14, 0.07, 'sine');
    burstAtEvent(event, 8);
    renderUI();
  }

  function onBeadClicked(bead, event) {
    if (state.tool === 'pliers') {
      state.beads = state.beads.filter((b) => b.id !== bead.id);
      playTone(ctx.audio, 340, 0.07, 'triangle');
      showToast('Popped bead with pliers!');
      burstAtEvent(event, 10);
      renderUI();
      return;
    }
    if (state.tool === 'sticker') {
      bead.sticker = bead.sticker === state.selectedSticker ? null : state.selectedSticker;
      playTone(ctx.audio, 740, 0.08, 'sine');
      showToast(bead.sticker ? 'Sticker stuck on bead!' : 'Sticker peeled off!');
      burstAtEvent(event, 10);
      renderUI();
      return;
    }
    // In add mode, tapping a bead recolors it to the active bead color
    bead.color = state.beadColor;
    bead.shape = state.beadShape;
    playTone(ctx.audio, 600, 0.06, 'sine');
    burstAtEvent(event, 6);
    renderUI();
  }

  function randomizeBracelet() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    state.stringId = pick(STRINGS).id;
    state.yarnAccentId = pick(STRINGS).id;
    state.charmId = pick(CHARMS.filter((c) => c.id !== 'none')).id;
    const count = 8 + Math.floor(Math.random() * 6);
    state.beads = [];
    for (let i = 0; i < count; i++) {
      state.beads.push({
        id: state.nextBeadId++,
        color: pick(BEAD_COLORS).color,
        shape: pick(BEAD_SHAPES).id,
        sticker: Math.random() < 0.45 ? pick(STICKERS).id : null,
      });
    }
    playTone(ctx.audio, 660, 0.1, 'sine');
    spawnSparkles(width / 2, height * 0.45, 22);
    showToast('Surprise rainbow bracelet!');
    renderUI();
  }

  function drawBraidedYarnEllipse(svg, cx, cy, rx, ry, colorA, colorB, colorC, thickness = 9) {
    const steps = 84;
    const waves = 18;
    const amp = 7.5;
    // Soft woven base cord so there are never gaps
    svg.appendChild(svgEl('ellipse', {
      cx,
      cy,
      rx,
      ry,
      fill: 'none',
      stroke: 'rgba(15, 23, 42, 0.16)',
      'stroke-width': thickness * 2.5,
    }));

    const strands = [
      { phase: 0, color: colorA, w: thickness },
      { phase: (Math.PI * 2) / 3, color: colorB, w: thickness },
      { phase: (Math.PI * 4) / 3, color: colorC, w: thickness * 0.88 },
    ];

    for (const s of strands) {
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const wave = Math.sin(ang * waves + s.phase) * amp;
        const rxi = rx + wave;
        const ryi = ry + wave * 0.65;
        const x = cx + Math.cos(ang) * rxi;
        const y = cy + Math.sin(ang) * ryi;
        d += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      svg.appendChild(svgEl('path', {
        d: d + 'Z',
        fill: 'none',
        stroke: s.color,
        'stroke-width': s.w,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }));
    }
  }

  function renderBuildSVG() {
    const svg = svgEl('svg', { viewBox: '0 0 720 290', class: 'bb-svg' });
    createRainbowDefs(svg);

    const cx = 360;
    const cy = 148;
    const rx = 250;
    const ry = 82;
    const stroke = getStringStroke(state);

    // Subtle center glow shadow (no hot pink cloud bubbles!)
    svg.appendChild(svgEl('ellipse', {
      cx,
      cy: cy + 8,
      rx: rx + 12,
      ry: ry + 10,
      fill: 'rgba(15, 23, 42, 0.08)',
    }));

    // Main bracelet strand
    if (state.category === 'yarn') {
      const yarnAccent = getYarnAccent(state);
      const yarnTwist3 = getYarnTwist3(state);
      drawBraidedYarnEllipse(svg, cx, cy, rx, ry, stroke, yarnAccent, yarnTwist3, 9);
    } else {
      svg.appendChild(svgEl('ellipse', {
        cx,
        cy,
        rx,
        ry,
        fill: 'none',
        stroke,
        'stroke-width': 8,
      }));
    }

    // Center clasp at top
    svg.appendChild(svgEl('circle', {
      cx,
      cy: cy - ry,
      r: 9,
      fill: '#fde047',
      stroke: '#ca8a04',
      'stroke-width': 2.5,
    }));

    // Place beads evenly around the loop (and wrap onto extra loops when you add tons!)
    const n = state.beads.length;
    if (n > 0) {
      const perRing = 24;
      const beadSize = n <= 16 ? 38 : n <= 28 ? Math.max(24, Math.round(38 * (16 / n) * 1.15)) : 22;
      for (let i = 0; i < n; i++) {
        const ring = Math.floor(i / perRing);
        const idxInRing = i % perRing;
        const countInRing = Math.min(perRing, n - ring * perRing);
        const ringScale = Math.max(0.58, 1 - ring * 0.16);
        const startAng = Math.PI * 0.14;
        const endAng = Math.PI * 1.86;
        const span = endAng - startAng;
        const t = countInRing === 1 ? 0.5 : idxInRing / (countInRing - 1);
        const ang = Math.PI * 0.5 + (t - 0.5) * span * 0.88;
        const bx = cx + Math.cos(ang) * (rx * ringScale);
        const by = cy + Math.sin(ang) * (ry * ringScale);
        const sz = BEAD_SIZES.find((s) => s.id === (state.beads[i].size || 'md'))?.scale || 1;
        const node = drawBeadNode(state.beads[i], bx, by, Math.round(beadSize * sz), (b) => onBeadClicked(b));
        svg.appendChild(node);
      }
    }

    // Dangling centerpiece charm at the very bottom
    const charm = ALL_CHARMS.find((c) => c.id === state.charmId);
    if (charm && charm.id !== 'none') {
      const charmY = cy + ry + 36;
      svg.appendChild(svgEl('line', {
        x1: cx,
        y1: cy + ry,
        x2: cx,
        y2: charmY - 12,
        stroke: '#f59e0b',
        'stroke-width': 3,
      }));
      const charmG = svgEl('g', { class: 'bb-bead-hit' });
      charmG.appendChild(svgEl('circle', {
        cx,
        cy: charmY,
        r: 22,
        fill: '#fff',
        stroke: '#f472b6',
        'stroke-width': 2.5,
      }));
      const txt = svgEl('text', {
        x: cx,
        y: charmY + 9,
        'text-anchor': 'middle',
        'font-size': 24,
        'pointer-events': 'none',
      });
      txt.textContent = charm.emoji;
      charmG.appendChild(txt);
      if (state.charmSticker) {
        const st = STICKERS.find((s) => s.id === state.charmSticker);
        if (st) {
          charmG.appendChild(svgEl('circle', {
            cx: cx + 15,
            cy: charmY - 14,
            r: 10,
            fill: '#fff',
            stroke: '#f472b6',
            'stroke-width': 1.5,
            'pointer-events': 'none',
          }));
          const stTxt = svgEl('text', {
            x: cx + 15,
            y: charmY - 10,
            'text-anchor': 'middle',
            'font-size': 12,
            'pointer-events': 'none',
          });
          stTxt.textContent = st.emoji;
          charmG.appendChild(stTxt);
        }
      }
      charmG.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.tool === 'sticker') {
          state.charmSticker = state.charmSticker === state.selectedSticker ? null : state.selectedSticker;
          playTone(ctx.audio, 760, 0.08, 'sine');
          showToast(state.charmSticker ? 'Sticker stuck on charm!' : 'Sticker peeled off charm!');
          burstAtEvent(e, 12);
          renderUI();
        } else if (state.tool === 'pliers') {
          if (state.charmSticker) {
            state.charmSticker = null;
            playTone(ctx.audio, 340, 0.07, 'triangle');
            showToast('Popped sticker off charm!');
          } else {
            state.charmId = 'none';
            playTone(ctx.audio, 320, 0.07, 'triangle');
            showToast('Removed charm with pliers!');
          }
          burstAtEvent(e, 10);
          renderUI();
        } else {
          showToast('Pick a sticker or pliers to decorate this charm!');
          playTone(ctx.audio, 540, 0.06, 'sine');
        }
      });
      svg.appendChild(charmG);
    }

    // Helpful center button to quickly add a bead
    const addG = svgEl('g', { style: 'cursor: pointer;' });
    addG.appendChild(svgEl('rect', {
      x: cx - 104,
      y: cy - 22,
      width: 208,
      height: 44,
      rx: 22,
      fill: 'rgba(255,255,255,0.95)',
      stroke: '#f472b6',
      'stroke-width': 2.2,
    }));
    const addText = svgEl('text', {
      x: cx,
      y: cy + 5,
      'text-anchor': 'middle',
      fill: '#9d174d',
      'font-size': 14.5,
      'font-weight': 800,
    });
    addText.textContent = state.tool === 'pliers'
      ? '🔧 Tap a bead to pop'
      : state.tool === 'sticker'
        ? '✨ Tap bead for sticker'
        : '+ Add Bead Here';
    addG.appendChild(addText);
    addG.addEventListener('click', (e) => addBead(e));
    svg.appendChild(addG);

    return svg;
  }

  function renderTryOnSVG() {
    const svg = svgEl('svg', { viewBox: '0 0 720 290', class: 'bb-svg' });
    createRainbowDefs(svg);

    const defs = svg.querySelector('defs') || svgEl('defs');
    // Soft realistic skin gradient
    const skinGrad = svgEl('linearGradient', { id: 'bbSkinGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    skinGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.18' }));
    skinGrad.appendChild(svgEl('stop', { offset: '45%', 'stop-color': '#ffffff', 'stop-opacity': '0' }));
    skinGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#451a03', 'stop-opacity': '0.2' }));
    defs.appendChild(skinGrad);

    const sleeveGrad = svgEl('linearGradient', { id: 'bbSleeveGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    sleeveGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#fff', 'stop-opacity': '0.22' }));
    sleeveGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0f172a', 'stop-opacity': '0.2' }));
    defs.appendChild(sleeveGrad);

    // Subtle soft drop shadow beneath the hand
    svg.appendChild(svgEl('ellipse', { cx: 368, cy: 174, rx: 280, ry: 54, fill: 'rgba(15, 23, 42, 0.16)' }));

    // Natural sleeve cuff
    svg.appendChild(svgEl('path', {
      d: 'M 40 94 Q 120 88 196 102 L 196 196 Q 120 208 40 198 Z',
      fill: state.sleeveColor,
      stroke: 'rgba(255,255,255,0.65)',
      'stroke-width': 2.5,
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 40 94 Q 120 88 196 102 L 196 196 Q 120 208 40 198 Z',
      fill: 'url(#bbSleeveGrad)',
    }));

    // Sculpted forearm, wrist, palm & natural tapered fingers
    const handPath = [
      'M 190 108',
      'C 270 112, 340 114, 420 102',
      'C 442 96, 468 72, 492 66',
      'C 508 62, 518 76, 504 90',
      'C 492 100, 480 106, 488 110',
      'C 526 102, 578 96, 594 108',
      'C 604 116, 594 128, 570 128',
      'L 534 128',
      'C 574 128, 616 126, 622 139',
      'C 626 150, 612 158, 578 156',
      'L 538 154',
      'C 576 156, 612 158, 612 170',
      'C 612 180, 596 186, 566 182',
      'L 530 176',
      'C 558 182, 586 188, 582 199',
      'C 578 208, 558 208, 526 198',
      'C 482 198, 444 196, 412 190',
      'C 332 180, 266 182, 190 188 Z',
    ].join(' ');

    svg.appendChild(svgEl('path', { d: handPath, fill: state.skinColor }));
    svg.appendChild(svgEl('path', { d: handPath, fill: 'url(#bbSkinGrad)' }));

    // Subtle fingernails for realism
    [
      [584, 108, 9, 4.5, 10],
      [608, 139, 10, 4.8, 2],
      [598, 169, 9.5, 4.5, -2],
      [570, 196, 8.5, 4, -8],
      [496, 72, 9, 4.5, -24],
    ].forEach(([nx, ny, rx, ry, rot]) => {
      svg.appendChild(svgEl('ellipse', {
        cx: nx,
        cy: ny,
        rx,
        ry,
        fill: 'rgba(255, 241, 242, 0.72)',
        stroke: 'rgba(190, 120, 120, 0.25)',
        'stroke-width': 0.8,
        transform: `rotate(${rot} ${nx} ${ny})`,
      }));
    });

    // Subtle soft shadow of bracelet cast onto the wrist
    const bx = 342;
    svg.appendChild(svgEl('path', {
      d: `M ${bx + 5} 112 Q ${bx + 30} 150 ${bx + 5} 188`,
      fill: 'none',
      stroke: 'rgba(15, 23, 42, 0.18)',
      'stroke-width': state.category === 'yarn' ? 18 : 10,
      'stroke-linecap': 'round',
    }));

    // Bracelet wrapped naturally across the wrist
    const stroke = getStringStroke(state);
    if (state.category === 'yarn') {
      const yAccent = getYarnAccent(state);
      const yTwist3 = getYarnTwist3(state);
      const strands = [
        { phase: 0, color: stroke, w: 8 },
        { phase: (Math.PI * 2) / 3, color: yAccent, w: 8 },
        { phase: (Math.PI * 4) / 3, color: yTwist3, w: 7 },
      ];
      for (const s of strands) {
        let d = '';
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const y = 112 + t * 76;
          const baseCurve = Math.sin(t * Math.PI) * 18;
          const braid = Math.sin(t * Math.PI * 6 + s.phase) * 4.5;
          const x = bx + baseCurve + braid;
          d += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `;
        }
        svg.appendChild(svgEl('path', {
          d,
          fill: 'none',
          stroke: s.color,
          'stroke-width': s.w,
          'stroke-linecap': 'round',
        }));
      }
    } else {
      svg.appendChild(svgEl('path', {
        d: `M ${bx} 112 Q ${bx + 24} 150 ${bx} 188`,
        fill: 'none',
        stroke,
        'stroke-width': 8,
        'stroke-linecap': 'round',
      }));
    }

    const n = state.beads.length;
    const perWristRow = 7;
    const wristBeadSize = n <= 7 ? 24 : n <= 18 ? 20 : 16;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perWristRow);
      const idx = i % perWristRow;
      const rowCount = Math.min(perWristRow, n - row * perWristRow);
      const t = rowCount === 1 ? 0.5 : idx / (rowCount - 1);
      const y = 116 + t * 68;
      const x = bx - row * 20 + Math.sin(t * Math.PI) * 14;
      svg.appendChild(drawBeadNode(state.beads[i], x, y, wristBeadSize, null));
    }

    const charm = ALL_CHARMS.find((c) => c.id === state.charmId);
    if (charm && charm.id !== 'none') {
      const cy = 222;
      svg.appendChild(svgEl('line', {
        x1: bx,
        y1: 188,
        x2: bx,
        y2: cy - 12,
        stroke: '#f59e0b',
        'stroke-width': 3,
      }));
      svg.appendChild(svgEl('circle', {
        cx: bx,
        cy,
        r: 18,
        fill: '#fff',
        stroke: '#f472b6',
        'stroke-width': 2.5,
      }));
      const txt = svgEl('text', { x: bx, y: cy + 8, 'text-anchor': 'middle', 'font-size': 22 });
      txt.textContent = charm.emoji;
      svg.appendChild(txt);
      if (state.charmSticker) {
        const st = ALL_STICKERS.find((s) => s.id === state.charmSticker);
        if (st) {
          svg.appendChild(svgEl('circle', {
            cx: bx + 13,
            cy: cy - 12,
            r: 8.5,
            fill: '#fff',
            stroke: '#f472b6',
            'stroke-width': 1.4,
          }));
          const stTxt = svgEl('text', {
            x: bx + 13,
            y: cy - 8.5,
            'text-anchor': 'middle',
            'font-size': 10,
          });
          stTxt.textContent = st.emoji;
          svg.appendChild(stTxt);
        }
      }
    }

    const label = svgEl('text', {
      x: 360,
      y: 268,
      'text-anchor': 'middle',
      fill: '#fff',
      stroke: 'rgba(15, 23, 42, 0.45)',
      'stroke-width': 3,
      'paint-order': 'stroke',
      'font-size': 15,
      'font-weight': 800,
    });
    label.textContent = `Looking gorgeous! (${state.category === 'yarn' ? 'Yarn' : 'Beaded'} • ${state.beads.length} beads)`;
    svg.appendChild(label);

    return svg;
  }

  function renderTrayContents(container) {
    if (state.step === 'tryon') {
      const wrap = document.createElement('div');
      wrap.className = 'bb-tryon-controls';

      const skinGroup = document.createElement('div');
      skinGroup.className = 'bb-tryon-group';
      skinGroup.append('Wrist:');
      for (const s of SKIN_TONES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `bb-dot-btn${state.skinColor === s.color ? ' is-selected' : ''}`;
        b.style.background = s.color;
        b.addEventListener('click', () => {
          state.skinColor = s.color;
          playTone(ctx.audio, 540, 0.05);
          renderUI();
        });
        skinGroup.appendChild(b);
      }

      const sleeveGroup = document.createElement('div');
      sleeveGroup.className = 'bb-tryon-group';
      sleeveGroup.append('Sleeve:');
      for (const sl of SLEEVE_COLORS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `bb-dot-btn${state.sleeveColor === sl.color ? ' is-selected' : ''}`;
        b.style.background = sl.color === 'url(#bbRainbowGrad)'
          ? 'linear-gradient(90deg,#fb7185,#facc15,#34d399,#38bdf8,#c084fc)'
          : sl.color;
        b.addEventListener('click', () => {
          state.sleeveColor = sl.color;
          playTone(ctx.audio, 600, 0.05);
          renderUI();
        });
        sleeveGroup.appendChild(b);
      }

      wrap.append(skinGroup, sleeveGroup);
      container.appendChild(wrap);
      return;
    }

    const row = document.createElement('div');
    row.className = 'bb-items-row';

    if (state.trayTab === 'string') {
      const activeStrings = state.profile === 'archie' ? ARCHIE_STRINGS : STRINGS;
      if (state.category === 'yarn') {
        for (const [slot, label] of [[1, 'Twist 1'], [2, 'Twist 2'], [3, 'Twist 3']]) {
          const sBtn = document.createElement('button');
          sBtn.type = 'button';
          sBtn.className = `bb-tab-btn${state.activeTwistSlot === slot ? ' is-active' : ''}`;
          sBtn.textContent = label;
          sBtn.style.flex = '0 0 auto';
          sBtn.addEventListener('click', () => {
            state.activeTwistSlot = slot;
            playTone(ctx.audio, 480 + slot * 50, 0.05);
            renderUI();
          });
          row.appendChild(sBtn);
        }
        const div = document.createElement('div');
        div.className = 'bb-divider';
        row.appendChild(div);
      }
      const selectedId = state.category === 'yarn'
        ? (state.activeTwistSlot === 2 ? state.yarnAccentId : state.activeTwistSlot === 3 ? state.yarnTwist3Id : state.stringId)
        : state.stringId;
      for (const s of activeStrings) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bb-chip${selectedId === s.id ? ' is-selected' : ''}`;
        const sw = document.createElement('span');
        sw.className = `bb-swatch${state.category === 'yarn' ? ' is-yarn' : ''}`;
        sw.style.background = s.color === 'rainbow'
          ? 'linear-gradient(90deg,#fb7185,#fb923c,#facc15,#34d399,#38bdf8,#c084fc)'
          : s.color;
        const lbl = document.createElement('span');
        lbl.textContent = s.label;
        chip.append(sw, lbl);
        chip.addEventListener('click', () => {
          if (state.category === 'yarn') {
            if (state.activeTwistSlot === 2) state.yarnAccentId = s.id;
            else if (state.activeTwistSlot === 3) state.yarnTwist3Id = s.id;
            else state.stringId = s.id;
          } else {
            state.stringId = s.id;
          }
          playTone(ctx.audio, 480, 0.06);
          renderUI();
        });
        row.appendChild(chip);
      }
    } else if (state.trayTab === 'colors') {
      const activeColors = state.profile === 'archie' ? ARCHIE_BEAD_COLORS : BEAD_COLORS;
      for (const bc of activeColors) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bb-chip${state.beadColor === bc.color && state.tool === 'add' ? ' is-selected' : ''}`;
        const sw = document.createElement('span');
        sw.className = 'bb-swatch';
        sw.style.background = bc.color;
        const lbl = document.createElement('span');
        lbl.textContent = bc.label;
        chip.append(sw, lbl);
        chip.addEventListener('click', (e) => {
          state.tool = 'add';
          state.beadColor = bc.color;
          addBead(e);
        });
        row.appendChild(chip);
      }
    } else if (state.trayTab === 'shapes') {
      const activeShapes = state.profile === 'archie' ? ARCHIE_BEAD_SHAPES : BEAD_SHAPES;
      for (const sh of activeShapes) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bb-chip${state.beadShape === sh.id && state.tool === 'add' ? ' is-selected' : ''}`;
        const em = document.createElement('span');
        em.className = 'bb-emoji';
        em.textContent = sh.icon;
        const lbl = document.createElement('span');
        lbl.textContent = sh.label;
        chip.append(em, lbl);
        chip.addEventListener('click', () => {
          state.tool = 'add';
          state.beadShape = sh.id;
          playTone(ctx.audio, 560, 0.05);
          renderUI();
        });
        row.appendChild(chip);
      }
      const div = document.createElement('div');
      div.className = 'bb-divider';
      row.appendChild(div);
      for (const sz of BEAD_SIZES) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bb-chip${state.beadSize === sz.id && state.tool === 'add' ? ' is-selected' : ''}`;
        const em = document.createElement('span');
        em.className = 'bb-emoji';
        em.textContent = sz.icon;
        const lbl = document.createElement('span');
        lbl.textContent = sz.label;
        chip.append(em, lbl);
        chip.addEventListener('click', () => {
          state.tool = 'add';
          state.beadSize = sz.id;
          playTone(ctx.audio, 600, 0.05);
          renderUI();
        });
        row.appendChild(chip);
      }
    } else if (state.trayTab === 'stickers') {
      const activeStickers = state.profile === 'archie' ? ARCHIE_STICKERS : STICKERS;
      for (const st of activeStickers) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bb-chip${state.tool === 'sticker' && state.selectedSticker === st.id ? ' is-selected' : ''}`;
        const em = document.createElement('span');
        em.className = 'bb-emoji';
        em.textContent = st.emoji;
        const lbl = document.createElement('span');
        lbl.textContent = st.label;
        chip.append(em, lbl);
        chip.addEventListener('click', () => {
          state.tool = 'sticker';
          state.selectedSticker = st.id;
          playTone(ctx.audio, 720, 0.06);
          showToast(`Tap any bead or charm to stick a ${st.label}!`);
          renderUI();
        });
        row.appendChild(chip);
      }
    } else if (state.trayTab === 'character') {
      const makeLabel = (txt) => {
        const el = document.createElement('span');
        el.textContent = txt;
        el.style.cssText = 'font-weight:800;font-size:12px;color:#831843;flex:0 0 auto;margin-left:4px;';
        return el;
      };
      row.appendChild(makeLabel('Skin:'));
      for (const sk of SKIN_TONES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `bb-dot-btn${state.charSkin === sk.color ? ' is-selected' : ''}`;
        b.style.background = sk.color;
        b.addEventListener('click', () => {
          state.charSkin = sk.color;
          playTone(ctx.audio, 540, 0.05);
          renderUI();
        });
        row.appendChild(b);
      }
      row.appendChild(makeLabel('Hair:'));
      for (const hr of CHAR_HAIR_COLORS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `bb-dot-btn${state.charHair === hr.color ? ' is-selected' : ''}`;
        b.style.background = hr.color;
        b.addEventListener('click', () => {
          state.charHair = hr.color;
          playTone(ctx.audio, 580, 0.05);
          renderUI();
        });
        row.appendChild(b);
      }
      row.appendChild(makeLabel('Outfit:'));
      for (const ot of CHAR_OUTFITS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `bb-dot-btn${state.charOutfit === ot.color ? ' is-selected' : ''}`;
        b.style.background = ot.color;
        b.addEventListener('click', () => {
          state.charOutfit = ot.color;
          playTone(ctx.audio, 620, 0.05);
          renderUI();
        });
        row.appendChild(b);
      }
      row.appendChild(makeLabel('Extra:'));
      for (const acc of CHAR_ACCESSORIES) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bb-chip${state.charAcc === acc.id ? ' is-selected' : ''}`;
        chip.style.minWidth = '46px';
        chip.style.padding = '4px 8px';
        const em = document.createElement('span');
        em.className = 'bb-emoji';
        em.style.fontSize = '18px';
        em.textContent = acc.icon;
        chip.append(em);
        chip.addEventListener('click', () => {
          state.charAcc = acc.id;
          playTone(ctx.audio, 660, 0.05);
          renderUI();
        });
        row.appendChild(chip);
      }
    } else if (state.trayTab === 'charms') {
      const activeCharms = state.profile === 'archie' ? ARCHIE_CHARMS : CHARMS;
      for (const ch of activeCharms) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bb-chip${state.charmId === ch.id ? ' is-selected' : ''}`;
        const em = document.createElement('span');
        em.className = 'bb-emoji';
        em.textContent = ch.emoji;
        const lbl = document.createElement('span');
        lbl.textContent = ch.label;
        chip.append(em, lbl);
        chip.addEventListener('click', (e) => {
          state.charmId = ch.id;
          playTone(ctx.audio, 640, 0.07);
          burstAtEvent(e, 10);
          renderUI();
        });
        row.appendChild(chip);
      }
    }

    container.appendChild(row);
  }

  function createHawaiiSunsetScene() {
    const svg = svgEl('svg', {
      viewBox: '0 0 1200 720',
      preserveAspectRatio: 'xMidYMid slice',
      class: 'bb-scene',
      'aria-hidden': 'true',
    });

    const defs = svgEl('defs');

    const skyGrad = svgEl('linearGradient', { id: 'bbSky', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    [
      ['0%', '#17153b'],
      ['22%', '#4c1d95'],
      ['46%', '#db2777'],
      ['64%', '#fb7185'],
      ['78%', '#fdba74'],
      ['90%', '#fef08a'],
      ['100%', '#fed7aa'],
    ].forEach(([offset, color]) => skyGrad.appendChild(svgEl('stop', { offset, 'stop-color': color })));
    defs.appendChild(skyGrad);

    const sunGrad = svgEl('radialGradient', { id: 'bbSun', cx: '50%', cy: '50%', r: '50%' });
    sunGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#fef9c3', 'stop-opacity': '1' }));
    sunGrad.appendChild(svgEl('stop', { offset: '55%', 'stop-color': '#fde047', 'stop-opacity': '0.92' }));
    sunGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#fb7185', 'stop-opacity': '0' }));
    defs.appendChild(sunGrad);

    const cloudGrad = svgEl('linearGradient', { id: 'bbCotton', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    cloudGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#ffe4f1' }));
    cloudGrad.appendChild(svgEl('stop', { offset: '55%', 'stop-color': '#f9a8d4' }));
    cloudGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#c084fc', 'stop-opacity': '0.88' }));
    defs.appendChild(cloudGrad);

    const waveDeep = svgEl('linearGradient', { id: 'bbWaveDeep', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    waveDeep.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#0284c7' }));
    waveDeep.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0369a1' }));
    defs.appendChild(waveDeep);

    const waveMid = svgEl('linearGradient', { id: 'bbWaveMid', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    waveMid.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#38bdf8' }));
    waveMid.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0284c7' }));
    defs.appendChild(waveMid);

    const waveFront = svgEl('linearGradient', { id: 'bbWaveFront', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    waveFront.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#7dd3fc' }));
    waveFront.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0ea5e9' }));
    defs.appendChild(waveFront);

    svg.appendChild(defs);

    // Sky
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: 1200, height: 520, fill: 'url(#bbSky)' }));

    // Twinkling twilight stars
    const stars = [
      [110, 56, 2.2], [230, 88, 1.6], [360, 42, 2.0], [490, 96, 1.5], [630, 48, 2.4],
      [780, 74, 1.7], [920, 40, 2.2], [1050, 82, 1.9], [1140, 122, 1.5], [160, 145, 1.4],
      [440, 138, 1.8], [860, 134, 1.6], [700, 120, 1.3], [540, 32, 1.8], [990, 148, 1.5],
    ];
    for (const [sx, sy, sr] of stars) {
      svg.appendChild(svgEl('circle', { cx: sx, cy: sy, r: sr, fill: '#fff', opacity: 0.85 }));
    }

    // Glowing sunset sun
    svg.appendChild(svgEl('circle', { cx: 600, cy: 465, r: 190, fill: 'url(#bbSun)' }));
    svg.appendChild(svgEl('circle', { cx: 600, cy: 465, r: 84, fill: '#fef3c7', opacity: 0.94 }));

    // Pink cotton candy clouds
    function addCloud(cx, cy, s) {
      const g = svgEl('g', { opacity: 0.9 });
      [
        [-75 * s, 10 * s, 44 * s],
        [-32 * s, -12 * s, 56 * s],
        [18 * s, -18 * s, 60 * s],
        [68 * s, -4 * s, 48 * s],
        [102 * s, 12 * s, 36 * s],
      ].forEach(([dx, dy, r]) => {
        g.appendChild(svgEl('circle', { cx: cx + dx, cy: cy + dy, r, fill: 'url(#bbCotton)' }));
      });
      g.appendChild(svgEl('ellipse', {
        cx: cx + 10 * s,
        cy: cy + 20 * s,
        rx: 120 * s,
        ry: 24 * s,
        fill: 'url(#bbCotton)',
      }));
      svg.appendChild(g);
    }
    addCloud(190, 210, 1.05);
    addCloud(980, 185, 1.15);
    addCloud(340, 320, 0.8);
    addCloud(870, 315, 0.88);
    addCloud(600, 235, 0.7);

    // Distant Hawaiian island silhouette
    svg.appendChild(svgEl('path', {
      d: 'M 0 470 Q 120 400 260 448 Q 330 472 390 478 L 0 480 Z',
      fill: '#311b4e',
      opacity: 0.55,
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 860 478 Q 960 412 1080 436 Q 1140 448 1200 426 L 1200 480 Z',
      fill: '#311b4e',
      opacity: 0.5,
    }));

    // Layered light-blue ocean waves with shading
    svg.appendChild(svgEl('path', {
      d: 'M 0 470 Q 150 452 300 470 T 600 470 T 900 470 T 1200 470 L 1200 720 L 0 720 Z',
      fill: 'url(#bbWaveDeep)',
    }));
    // Shimmering sunset reflection on ocean
    for (let i = 0; i < 6; i++) {
      svg.appendChild(svgEl('rect', {
        x: 525 + i * 8,
        y: 484 + i * 16,
        width: 150 - i * 16,
        height: 6,
        rx: 3,
        fill: '#fef08a',
        opacity: 0.55 - i * 0.07,
      }));
    }
    svg.appendChild(svgEl('path', {
      d: 'M 0 532 Q 160 502 320 534 T 640 530 T 960 536 T 1200 526 L 1200 720 L 0 720 Z',
      fill: 'url(#bbWaveMid)',
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 0 532 Q 160 502 320 534 T 640 530 T 960 536 T 1200 526',
      fill: 'none',
      stroke: 'rgba(255,255,255,0.45)',
      'stroke-width': 4,
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 0 600 Q 190 568 380 602 T 760 598 T 1200 604 L 1200 720 L 0 720 Z',
      fill: 'url(#bbWaveFront)',
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 0 600 Q 190 568 380 602 T 760 598 T 1200 604',
      fill: 'none',
      stroke: 'rgba(255,255,255,0.58)',
      'stroke-width': 5,
    }));

    return svg;
  }

  function createArchieDinoScene() {
    const svg = svgEl('svg', {
      viewBox: '0 0 1200 720',
      preserveAspectRatio: 'xMidYMid slice',
      class: 'bb-scene',
      'aria-hidden': 'true',
    });

    const defs = svgEl('defs');
    const sky = svgEl('linearGradient', { id: 'bbDinoSky', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    [
      ['0%', '#0f172a'],
      ['32%', '#1e3a8a'],
      ['60%', '#0284c7'],
      ['84%', '#38bdf8'],
      ['100%', '#bae6fd'],
    ].forEach(([offset, color]) => sky.appendChild(svgEl('stop', { offset, 'stop-color': color })));
    defs.appendChild(sky);

    const mtnFar = svgEl('linearGradient', { id: 'bbMtnFar', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    mtnFar.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#334155' }));
    mtnFar.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#1e293b' }));
    defs.appendChild(mtnFar);

    const mtnMid = svgEl('linearGradient', { id: 'bbMtnMid', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    mtnMid.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#0f766e' }));
    mtnMid.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#115e59' }));
    defs.appendChild(mtnMid);

    const hill = svgEl('linearGradient', { id: 'bbHill', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    hill.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#22c55e' }));
    hill.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#15803d' }));
    defs.appendChild(hill);
    svg.appendChild(defs);

    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: 1200, height: 720, fill: 'url(#bbDinoSky)' }));

    // Stars & bright moon
    [
      [120, 62, 2.2], [280, 95, 1.6], [420, 48, 2.0], [640, 56, 2.4],
      [780, 92, 1.5], [960, 44, 2.1], [1110, 78, 1.8], [520, 128, 1.5],
    ].forEach(([sx, sy, sr]) => svg.appendChild(svgEl('circle', { cx: sx, cy: sy, r: sr, fill: '#fff', opacity: 0.9 })));
    svg.appendChild(svgEl('circle', { cx: 1010, cy: 138, r: 52, fill: '#fef9c3', opacity: 0.95 }));

    // Distant majestic snowy mountain range
    svg.appendChild(svgEl('path', {
      d: 'M 0 520 L 160 280 L 310 430 L 490 210 L 660 440 L 820 260 L 1010 410 L 1140 290 L 1200 360 L 1200 720 L 0 720 Z',
      fill: 'url(#bbMtnFar)',
    }));
    // Snow caps
    svg.appendChild(svgEl('path', { d: 'M 490 210 L 446 270 L 490 258 L 535 274 Z', fill: '#e0f2fe', opacity: 0.85 }));
    svg.appendChild(svgEl('path', { d: 'M 160 280 L 124 334 L 162 322 L 198 336 Z', fill: '#e0f2fe', opacity: 0.78 }));
    svg.appendChild(svgEl('path', { d: 'M 820 260 L 784 314 L 822 302 L 856 318 Z', fill: '#e0f2fe', opacity: 0.78 }));

    // Mid green mountains
    svg.appendChild(svgEl('path', {
      d: 'M 0 560 Q 220 400 420 500 Q 640 380 860 490 Q 1040 410 1200 490 L 1200 720 L 0 720 Z',
      fill: 'url(#bbMtnMid)',
    }));

    // Foreground grassy dino valley
    svg.appendChild(svgEl('path', {
      d: 'M 0 595 Q 300 545 620 595 T 1200 580 L 1200 720 L 0 720 Z',
      fill: 'url(#bbHill)',
    }));

    // Cute dinosaurs roaming the valley!
    [
      { x: 145, y: 582, emoji: '🦕', size: 78 },
      { x: 1030, y: 576, emoji: '🦖', size: 74 },
      { x: 310, y: 604, emoji: '🦕', size: 46 },
    ].forEach((d) => {
      const t = svgEl('text', { x: d.x, y: d.y, 'font-size': d.size, 'text-anchor': 'middle' });
      t.textContent = d.emoji;
      svg.appendChild(t);
    });

    return svg;
  }

  function createBackdropImage(src, alt) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt;
    img.className = 'bb-scene';
    return img;
  }

  function createCharacterSVG() {
    const svg = svgEl('svg', { viewBox: '0 0 130 176', class: 'bb-beach-char', 'aria-hidden': 'true' });
    // Soft sand shadow under feet
    svg.appendChild(svgEl('ellipse', { cx: 65, cy: 162, rx: 34, ry: 7, fill: 'rgba(120, 53, 15, 0.22)' }));

    // Colorful surfboard resting beside her!
    svg.appendChild(svgEl('path', {
      d: 'M 98 28 Q 118 72 110 156 Q 100 164 90 156 Q 82 72 98 28 Z',
      fill: '#38bdf8',
      stroke: '#fff',
      'stroke-width': 2.5,
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 98 34 Q 104 92 100 156',
      fill: 'none',
      stroke: '#f472b6',
      'stroke-width': 5,
      'stroke-linecap': 'round',
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 90 88 Q 100 80 111 88',
      fill: 'none',
      stroke: '#facc15',
      'stroke-width': 4,
    }));

    // Flowing hair back layer
    svg.appendChild(svgEl('path', {
      d: 'M 38 42 Q 30 68 34 94 Q 44 86 50 96 Q 60 88 70 96 Q 78 86 86 94 Q 90 66 82 42 Z',
      fill: state.charHair,
    }));

    // Legs with flip-flops
    svg.appendChild(svgEl('rect', { x: 48, y: 120, width: 12, height: 38, rx: 6, fill: state.charSkin }));
    svg.appendChild(svgEl('rect', { x: 64, y: 120, width: 12, height: 38, rx: 6, fill: state.charSkin }));
    svg.appendChild(svgEl('ellipse', { cx: 54, cy: 158, rx: 8, ry: 3.5, fill: '#f472b6' }));
    svg.appendChild(svgEl('ellipse', { cx: 70, cy: 158, rx: 8, ry: 3.5, fill: '#f472b6' }));

    // Beach sundress / outfit with cute ruffled skirt
    svg.appendChild(svgEl('path', {
      d: 'M 42 74 L 82 74 L 90 124 Q 62 132 34 124 Z',
      fill: state.charOutfit,
      stroke: 'rgba(255,255,255,0.85)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }));
    // White waist ribbon
    svg.appendChild(svgEl('rect', { x: 41, y: 88, width: 42, height: 6, rx: 3, fill: 'rgba(255,255,255,0.85)' }));

    // Arms (one waving, one holding beach bucket!)
    svg.appendChild(svgEl('path', {
      d: 'M 42 78 Q 22 68 18 48',
      fill: 'none',
      stroke: state.charSkin,
      'stroke-width': 10,
      'stroke-linecap': 'round',
    }));
    // Her custom bracelet shining right on her waving wrist!
    svg.appendChild(svgEl('ellipse', {
      cx: 21,
      cy: 56,
      rx: 7,
      ry: 4,
      fill: state.beadColor,
      stroke: '#fde047',
      'stroke-width': 2,
      transform: 'rotate(-20 21 56)',
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 82 78 Q 92 94 86 112',
      fill: 'none',
      stroke: state.charSkin,
      'stroke-width': 10,
      'stroke-linecap': 'round',
    }));

    // Neck & realistic proportioned head
    svg.appendChild(svgEl('rect', { x: 56, y: 58, width: 12, height: 18, rx: 5, fill: state.charSkin }));
    svg.appendChild(svgEl('ellipse', { cx: 62, cy: 46, rx: 20, ry: 22, fill: state.charSkin }));

    // Layered bangs / hair top
    svg.appendChild(svgEl('path', {
      d: 'M 42 42 Q 44 20 62 20 Q 80 20 82 42 Q 72 30 62 32 Q 52 28 42 42 Z',
      fill: state.charHair,
    }));

    // Expressive eyes, eyelashes, rosy cheeks & joyful smile
    svg.appendChild(svgEl('ellipse', { cx: 54, cy: 46, rx: 3, ry: 3.6, fill: '#1e293b' }));
    svg.appendChild(svgEl('ellipse', { cx: 70, cy: 46, rx: 3, ry: 3.6, fill: '#1e293b' }));
    svg.appendChild(svgEl('circle', { cx: 55, cy: 44.5, r: 1.2, fill: '#fff' }));
    svg.appendChild(svgEl('circle', { cx: 71, cy: 44.5, r: 1.2, fill: '#fff' }));
    svg.appendChild(svgEl('ellipse', { cx: 48, cy: 52, rx: 4, ry: 2.2, fill: 'rgba(244,114,182,0.5)' }));
    svg.appendChild(svgEl('ellipse', { cx: 76, cy: 52, rx: 4, ry: 2.2, fill: 'rgba(244,114,182,0.5)' }));
    svg.appendChild(svgEl('path', {
      d: 'M 55 55 Q 62 61 69 55',
      fill: 'none',
      stroke: '#9f1239',
      'stroke-width': 2.2,
      'stroke-linecap': 'round',
    }));

    // Beach accessories
    if (state.charAcc === 'shades') {
      svg.appendChild(svgEl('rect', { x: 46, y: 41, width: 14, height: 9, rx: 4, fill: '#0f172a', stroke: '#facc15', 'stroke-width': 1.2 }));
      svg.appendChild(svgEl('rect', { x: 64, y: 41, width: 14, height: 9, rx: 4, fill: '#0f172a', stroke: '#facc15', 'stroke-width': 1.2 }));
      svg.appendChild(svgEl('line', { x1: 60, y1: 45, x2: 64, y2: 45, stroke: '#facc15', 'stroke-width': 1.6 }));
    } else if (state.charAcc === 'hat') {
      svg.appendChild(svgEl('ellipse', { cx: 62, cy: 26, rx: 32, ry: 7, fill: '#fde047', stroke: '#ca8a04', 'stroke-width': 1.6 }));
      svg.appendChild(svgEl('path', { d: 'M 44 26 Q 62 8 80 26 Z', fill: '#facc15', stroke: '#ca8a04', 'stroke-width': 1.6 }));
      svg.appendChild(svgEl('path', { d: 'M 45 23 Q 62 27 79 23', fill: 'none', stroke: '#f472b6', 'stroke-width': 4 }));
    } else if (state.charAcc === 'crown') {
      const t = svgEl('text', { x: 62, y: 24, 'text-anchor': 'middle', 'font-size': 22 });
      t.textContent = '👑';
      svg.appendChild(t);
    } else if (state.charAcc === 'bow') {
      const t = svgEl('text', { x: 76, y: 28, 'text-anchor': 'middle', 'font-size': 20 });
      t.textContent = '🎀';
      svg.appendChild(t);
    }

    return svg;
  }

  function renderUI() {
    const isPliers = state.tool === 'pliers' && state.step === 'build';
    root.classList.toggle('is-archie', state.profile === 'archie');
    root.classList.toggle('is-pliers', isPliers);
    pliersEl.style.display = isPliers ? 'block' : 'none';
    root.innerHTML = '';
    root.appendChild(
      state.profile === 'archie'
        ? createBackdropImage(dinoBg, 'Majestic twilight dinosaur mountains')
        : createBackdropImage(hawaiiBg, 'Realistic Hawaiian twilight beach sunset')
    );
    if (state.profile === 'ava') {
      const tint = document.createElement('div');
      tint.className = 'bb-sky-tint';
      root.appendChild(tint);
    }

    // Top bar
    const topbar = document.createElement('div');
    topbar.className = 'bb-topbar';

    const brand = document.createElement('div');
    brand.className = 'bb-brand';
    brand.textContent = state.profile === 'archie'
      ? "🦖 Archie's Dino Bead Lab"
      : "📿 Ava's Rainbow Bead Boutique";
    topbar.appendChild(brand);

    const profiles = document.createElement('div');
    profiles.className = 'bb-profiles';
    for (const [pid, label] of [['ava', '💖 Ava Mode'], ['archie', '🦖 Archie Mode']]) {
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = `bb-profile-btn is-${pid}${state.profile === pid ? ' is-active' : ''}`;
      pBtn.textContent = label;
      pBtn.addEventListener('click', () => {
        state.profile = pid;
        if (pid === 'archie') {
          state.selectedSticker = 'trex';
          if (state.trayTab === 'character') state.trayTab = 'colors';
          showToast("Archie's Dino & Toy mode!");
        } else {
          state.selectedSticker = 'heart';
          showToast("Ava's Hawaii Sunset mode!");
        }
        playTone(ctx.audio, pid === 'archie' ? 440 : 660, 0.08, 'sine');
        spawnSparkles(width / 2, height * 0.25, 16);
        renderUI();
      });
      profiles.appendChild(pBtn);
    }
    topbar.appendChild(profiles);

    const cats = document.createElement('div');
    cats.className = 'bb-categories';
    for (const [id, label] of [['beaded', '✨ Beaded'], ['yarn', '🧶 Yarn']]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bb-cat-btn${state.category === id ? ' is-active' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', () => {
        state.category = id;
        playTone(ctx.audio, 500, 0.06);
        renderUI();
      });
      cats.appendChild(btn);
    }
    topbar.appendChild(cats);

    const topActions = document.createElement('div');
    topActions.className = 'bb-top-actions';
    const tryBtn = document.createElement('button');
    tryBtn.type = 'button';
    tryBtn.className = 'bb-tryon-btn';
    tryBtn.textContent = state.step === 'build' ? 'Try It On! 💕' : '← Edit Bracelet';
    tryBtn.addEventListener('click', () => {
      state.step = state.step === 'build' ? 'tryon' : 'build';
      playTone(ctx.audio, state.step === 'tryon' ? 780 : 520, 0.1, 'sine');
      if (state.step === 'tryon') {
        spawnSparkles(width / 2, height * 0.42, 26);
      }
      renderUI();
    });
    topActions.appendChild(tryBtn);
    topbar.appendChild(topActions);

    root.appendChild(topbar);

    // Workspace
    const workspace = document.createElement('div');
    workspace.className = 'bb-workspace';

    const hint = document.createElement('div');
    hint.className = 'bb-hint';
    if (state.step === 'tryon') {
      hint.textContent = 'Pick a wrist & sleeve color to show off your creation!';
    } else if (state.tool === 'pliers') {
      hint.textContent = '🔧 Pliers ready — tap any bead on your bracelet to pop it off!';
    } else if (state.tool === 'sticker') {
      const st = ALL_STICKERS.find((s) => s.id === state.selectedSticker);
      hint.textContent = `Tap any bead or charm to put a tiny ${st?.emoji ?? ''} ${st?.label ?? ''} sticker on it!`;
    } else {
      hint.textContent = 'Tap a bead color below (or + Add Bead) to build your bracelet!';
    }
    workspace.appendChild(hint);

    const stage = document.createElement('div');
    stage.className = 'bb-stage-card';
    stage.appendChild(state.step === 'tryon' ? renderTryOnSVG() : renderBuildSVG());

    const toast = document.createElement('div');
    toast.className = `bb-toast${state.toastTimer > 0 ? ' is-show' : ''}`;
    toast.textContent = state.toast;
    stage.appendChild(toast);

    workspace.appendChild(stage);
    if (state.profile === 'ava') {
      workspace.appendChild(createCharacterSVG());
    }

    // Saved bracelets corner gallery
    if (state.saved.length > 0) {
      const corner = document.createElement('div');
      corner.className = 'bb-saved-corner';
      state.saved.slice(0, 5).forEach((item, idx) => {
        const pill = document.createElement('div');
        pill.className = 'bb-saved-item';
        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'bb-saved-load';
        loadBtn.textContent = `📿 #${item.num} (${item.beads.length})`;
        loadBtn.addEventListener('click', () => {
          state.category = item.category;
          state.stringId = item.stringId;
          state.yarnAccentId = item.yarnAccentId || 'lavender';
          state.yarnTwist3Id = item.yarnTwist3Id || 'sky';
          state.charmId = item.charmId || 'none';
          state.charmSticker = item.charmSticker || null;
          state.beads = item.beads.map((b) => ({ ...b }));
          playTone(ctx.audio, 620, 0.08);
          showToast(`Loaded bracelet #${item.num}!`);
          renderUI();
        });
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'bb-saved-del';
        delBtn.textContent = '×';
        delBtn.title = 'Delete saved bracelet';
        delBtn.addEventListener('click', () => {
          state.saved.splice(idx, 1);
          storeSavedBracelets(state.saved);
          playTone(ctx.audio, 300, 0.06, 'triangle');
          showToast('Deleted saved bracelet.');
          renderUI();
        });
        pill.append(loadBtn, delBtn);
        corner.appendChild(pill);
      });
      workspace.appendChild(corner);
    }

    root.appendChild(workspace);

    // Bottom tray
    const tray = document.createElement('div');
    tray.className = 'bb-tray-wrap';

    const trayTabs = document.createElement('div');
    trayTabs.className = 'bb-tray-tabs';

    const tabsLeft = document.createElement('div');
    tabsLeft.className = 'bb-tabs-left';
    if (state.step === 'build') {
      const tabs = [
        ['string', state.category === 'yarn' ? '🧶 Yarn Colors' : '🧵 String'],
        ['colors', '🎨 Colors'],
        ['shapes', '🔷 Shapes & Sizes'],
        ['stickers', state.profile === 'archie' ? '🦕 Stickers' : '🌸 Stickers'],
        ['charms', state.profile === 'archie' ? '🦖 Charms' : '💖 Charms'],
        ...(state.profile === 'ava' ? [['character', '🧍 My Character']] : []),
      ];
      for (const [id, label] of tabs) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `bb-tab-btn${state.trayTab === id ? ' is-active' : ''}`;
        b.textContent = label;
        b.addEventListener('click', () => {
          state.trayTab = id;
          if (id === 'stickers') state.tool = 'sticker';
          else state.tool = 'add';
          playTone(ctx.audio, 520, 0.05);
          renderUI();
        });
        tabsLeft.appendChild(b);
      }
    } else {
      const info = document.createElement('span');
      info.style.fontWeight = '800';
      info.style.fontSize = '13px';
      info.style.color = '#9d174d';
      info.textContent = '✨ Try It On Studio';
      tabsLeft.appendChild(info);
    }

    const toolPills = document.createElement('div');
    toolPills.className = 'bb-tool-pills';

    const pliersBtn = document.createElement('button');
    pliersBtn.type = 'button';
    pliersBtn.className = `bb-tool-btn${state.tool === 'pliers' ? ' is-active' : ''}`;
    pliersBtn.textContent = '🔧 Pliers';
    pliersBtn.addEventListener('click', () => {
      state.step = 'build';
      state.tool = state.tool === 'pliers' ? 'add' : 'pliers';
      playTone(ctx.audio, 420, 0.06, 'triangle');
      renderUI();
    });

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'bb-tool-btn';
    undoBtn.textContent = '↩️ Undo';
    undoBtn.addEventListener('click', () => {
      if (state.beads.length > 0) {
        state.beads.pop();
        playTone(ctx.audio, 360, 0.06, 'triangle');
        renderUI();
      }
    });

    const snipBtn = document.createElement('button');
    snipBtn.type = 'button';
    snipBtn.className = 'bb-tool-btn';
    snipBtn.textContent = '✂️ Clear';
    snipBtn.addEventListener('click', () => {
      state.beads = [];
      state.charmId = 'none';
      state.charmSticker = null;
      playTone(ctx.audio, 280, 0.08, 'triangle');
      showToast('Snipped clean — ready for a fresh bracelet!');
      renderUI();
    });

    const randBtn = document.createElement('button');
    randBtn.type = 'button';
    randBtn.className = 'bb-tool-btn';
    randBtn.textContent = '🌈 Surprise';
    randBtn.addEventListener('click', randomizeBracelet);

    const inspireBtn = document.createElement('button');
    inspireBtn.type = 'button';
    inspireBtn.className = 'bb-tool-btn';
    inspireBtn.textContent = '💡 Inspire Me';
    inspireBtn.addEventListener('click', () => {
      const idea = getUniqueDailyInspiration(state.profile);
      showToast(idea);
      state.toastTimer = 4.5;
      playTone(ctx.audio, 740, 0.08, 'sine');
      spawnSparkles(width / 2, height * 0.2, 14);
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'bb-tool-btn';
    saveBtn.textContent = '💾 Save';
    saveBtn.addEventListener('click', () => {
      const nextNum = state.saved.length > 0 ? Math.max(...state.saved.map((s) => s.num || 0)) + 1 : 1;
      state.saved.unshift({
        num: nextNum,
        category: state.category,
        stringId: state.stringId,
        yarnAccentId: state.yarnAccentId,
        yarnTwist3Id: state.yarnTwist3Id,
        charmId: state.charmId,
        charmSticker: state.charmSticker,
        beads: state.beads.map((b) => ({ ...b })),
      });
      storeSavedBracelets(state.saved);
      playTone(ctx.audio, 800, 0.1, 'sine');
      spawnSparkles(width - 80, 120, 18);
      showToast(`Saved bracelet #${nextNum}!`);
      renderUI();
    });

    toolPills.append(pliersBtn, undoBtn, snipBtn, randBtn, inspireBtn, saveBtn);
    trayTabs.append(tabsLeft, toolPills);
    tray.appendChild(trayTabs);

    renderTrayContents(tray);
    root.appendChild(tray);
  }

  renderUI();

  return {
    update(dt) {
      if (state.toastTimer > 0) {
        state.toastTimer = Math.max(0, state.toastTimer - dt);
        if (state.toastTimer === 0) {
          const toastEl = root.querySelector('.bb-toast');
          toastEl?.classList.remove('is-show');
        }
      }
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const p = sparkles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        if (p.life <= 0) sparkles.splice(i, 1);
      }
    },
    render(drawCtx) {
      drawCtx.clearRect(0, 0, width, height);
      for (const p of sparkles) {
        drawCtx.save();
        drawCtx.globalAlpha = Math.max(0, p.life / p.maxLife);
        drawCtx.fillStyle = p.color;
        drawCtx.beginPath();
        drawCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        drawCtx.fill();
        drawCtx.restore();
      }
    },
    resize(nextW, nextH) {
      width = nextW;
      height = nextH;
    },
    reset() {
      state = defaultState();
      sparkles.length = 0;
      renderUI();
    },
    destroy() {
      root.remove();
      pliersEl.remove();
    },
  };
}
