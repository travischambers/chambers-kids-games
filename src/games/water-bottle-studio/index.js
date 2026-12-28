export const meta = {
  id: 'water-bottle-studio',
  name: 'Water Bottle Studio',
  icon: '🧴',
  blurb: 'Design your own dream Stanley or Owala with drinks, lids, charms, gems & stickers!',
  accent: '#f472b6',
  authors: ['Stella'],
  category: 'studios',
  order: 20,
};

const BOTTLE_COLORS = [
  { name: 'Berry', fill: ['#f472b6', '#db2777'] },
  { name: 'Lavender', fill: ['#c084fc', '#9333ea'] },
  { name: 'Mint', fill: ['#5eead4', '#14b8a6'] },
  { name: 'Sky', fill: ['#7dd3fc', '#0284c7'] },
  { name: 'Peach', fill: ['#fdba74', '#fb7185'] },
  { name: 'Lemon', fill: ['#fef08a', '#facc15'] },
  { name: 'Sage', fill: ['#86efac', '#22c55e'] },
  { name: 'Coral', fill: ['#fb7185', '#f97316'] },
  { name: 'Sunset', fill: ['#fde047', '#f472b6', '#a855f7'] },
  { name: 'Ocean', fill: ['#67e8f9', '#38bdf8', '#6366f1'] },
  { name: 'Cotton', fill: ['#fbcfe8', '#e9d5ff', '#bae6fd'] },
  { name: 'Pearl', fill: ['#ffffff', '#e2e8f0'] },
  { name: 'Midnight', fill: ['#334155', '#0f172a'] },
];

const LID_COLORS = ['#0f172a', '#ffffff', '#f472b6', '#a855f7', '#14b8a6', '#38bdf8', '#facc15', '#fb7185'];

const LID_STYLES = [
  { id: 'straw', label: '🥤 Straw' },
  { id: 'loop', label: '🔗 Loop' },
  { id: 'chug', label: '💧 Chug' },
  { id: 'flip', label: '✨ Flip' },
];

const DRINKS = [
  { id: 'water', label: '💧 Ice Water', colors: ['#bae6fd', '#38bdf8'] },
  { id: 'strawberry', label: '🍓 Pink Lem', colors: ['#fecdd3', '#fb7185'] },
  { id: 'boba', label: '🧋 Boba Tea', colors: ['#fde68a', '#c49a6c'], boba: true },
  { id: 'matcha', label: '🍵 Matcha', colors: ['#bbf7d0', '#4ade80'] },
  { id: 'orange', label: '🍊 Orange', colors: ['#fed7aa', '#fb923c'] },
  { id: 'berry', label: '🫐 Smoothie', colors: ['#e9d5ff', '#9333ea'] },
  { id: 'lemon', label: '🍋 Lemonade', colors: ['#fef9c3', '#facc15'] },
  { id: 'empty', label: '🫧 Empty', colors: [] },
];

const BOTTLE_SHAPES = [
  { id: 'stanley', label: '🥤 Stanley' },
  { id: 'owala', label: '💧 Owala' },
  { id: 'classic', label: 'Classic' },
  { id: 'slim', label: 'Slim' },
  { id: 'wide', label: 'Wide' },
  { id: 'jug', label: 'Jug' },
];

const CHARMS = ['', '💖', '🦋', '🌸', '🎀', '💎', '🍒', '⭐', '🧸'];
const TOPPERS = ['', '☁️', '🌸', '🎀', '🍓', '👑', '🦋', '💗', '🐻'];

const BACKGROUNDS = [
  { name: 'Cotton Candy', css: 'linear-gradient(135deg, #fbcfe8 0%, #e9d5ff 50%, #bae6fd 100%)' },
  { name: 'Peach Glow', css: 'linear-gradient(135deg, #ffedd5 0%, #fecdd3 55%, #fde68a 100%)' },
  { name: 'Mint Breeze', css: 'linear-gradient(135deg, #ccfbf1 0%, #d1fae5 50%, #e0f2fe 100%)' },
  { name: 'Sunset Sky', css: 'linear-gradient(180deg, #c084fc 0%, #f472b6 55%, #fdba74 100%)' },
  { name: 'Starry Night', css: 'linear-gradient(180deg, #0f172a 0%, #312e81 60%, #581c87 100%)' },
  { name: 'Studio White', css: 'radial-gradient(circle at 50% 35%, #ffffff 0%, #e2e8f0 100%)' },
  { name: 'Berry Pop', css: 'linear-gradient(135deg, #be185d 0%, #f472b6 50%, #fef08a 100%)' },
];

const STICKERS = [
  '💎', '✨', '🪩', '🌟', '🫧',
  '🤍', '🩷', '💜', '🩵', '💛',
  '🌸', '🦋', '💖', '⭐', '🌈',
  '🍓', '🍒', '🥑', '🧋', '🍦',
  '🌻', '🐚', '🌴', '🌊', '☀️',
  '🌙', '☁️', '🐶', '🐱', '🦄',
  '🐼', '👑', '🎵', '⚡', '🎀',
];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function mount(ctx) {
  const container = ctx.container;
  const audio = ctx.audio;

  // Hide the default canvas so our crisp interactive DOM/SVG studio shines!
  const prevCanvasDisplay = ctx.canvas.style.display;
  ctx.canvas.style.display = 'none';

  const state = {
    shape: 'stanley',
    colorIdx: 8, // Sunset ombre default
    lidStyle: 'straw',
    lidColor: '#f472b6',
    bootOn: true,
    bootColor: '#ffffff',
    bgIdx: 0,
    stickers: [],
    selectedStickerId: null,
    nextStickerId: 1,
    activeTab: 'bottle',
    bottleText: '',
    textColor: '#ffffff',
    textRot: -90,
    clearGlass: true,
    drinkId: 'strawberry',
    iceOn: true,
    charm: '💖',
    topper: '🎀',
    gemBrush: false,
    gemColor: '#f472b6',
    gems: [],
  };

  const GEM_COLORS = ['#ffffff', '#f472b6', '#c084fc', '#38bdf8', '#facc15', '#5eead4'];

  function playPop(freq = 540) {
    if (!audio || audio.isMuted?.() || !audio.ctx || !audio.compressor) return;
    try {
      const now = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(audio.compressor);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // Ignore audio errors
    }
  }

  const root = document.createElement('div');
  root.style.cssText = `
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: row;
    overflow: hidden;
    font-family: system-ui, -apple-system, sans-serif;
    user-select: none;
    touch-action: none;
    padding-top: 52px;
    box-sizing: border-box;
  `;

  const stage = document.createElement('div');
  stage.style.cssText = `
    flex: 1;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  `;

  const bottleWrap = document.createElement('div');
  bottleWrap.style.cssText = `
    position: relative;
    width: 280px;
    height: 440px;
    display: flex;
    align-items: center;
    justify-content: center;
  `;

  const svgNS = ['http:', '', 'www.w3.org', '2000', 'svg'].join('/');
  const bottleSvg = document.createElementNS(svgNS, 'svg');
  bottleSvg.setAttribute('viewBox', '0 0 280 440');
  bottleSvg.style.cssText = `
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 24px 36px rgba(15, 23, 42, 0.28));
    pointer-events: none;
  `;

  const stickerLayer = document.createElement('div');
  stickerLayer.style.cssText = `
    position: absolute;
    inset: 0;
    pointer-events: auto;
  `;

  const gemLayer = document.createElement('div');
  gemLayer.style.cssText = `
    position: absolute;
    inset: 0;
    pointer-events: none;
  `;

  const bottleTextEl = document.createElement('div');
  bottleTextEl.style.cssText = `
    position: absolute;
    left: 50%;
    top: 63%;
    transform: translate(-50%, -50%) rotate(-90deg);
    font-weight: 900;
    font-size: 28px;
    letter-spacing: 2px;
    white-space: nowrap;
    pointer-events: none;
    text-shadow: 0 2px 10px rgba(15, 23, 42, 0.25);
  `;

  const stickerControls = document.createElement('div');
  stickerControls.style.cssText = `
    position: absolute;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    display: none;
    gap: 8px;
    align-items: center;
    background: rgba(15, 23, 42, 0.85);
    color: #fff;
    padding: 8px 14px;
    border-radius: 999px;
    box-shadow: 0 10px 24px rgba(0,0,0,0.28);
    z-index: 20;
  `;

  const panel = document.createElement('div');
  panel.style.cssText = `
    width: min(330px, 42vw);
    min-width: 240px;
    background: rgba(15, 23, 42, 0.88);
    backdrop-filter: blur(14px);
    color: #f8fafc;
    display: flex;
    flex-direction: column;
    border-left: 1px solid rgba(255,255,255,0.16);
    padding: 12px;
    gap: 10px;
    overflow-y: auto;
    box-sizing: border-box;
  `;

  const tabBar = document.createElement('div');
  tabBar.style.cssText = `
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 5px;
  `;

  const panelBody = document.createElement('div');
  panelBody.style.cssText = `
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1;
  `;

  const actionRow = document.createElement('div');
  actionRow.style.cssText = `
    display: flex;
    gap: 8px;
    padding-top: 6px;
    border-top: 1px solid rgba(255,255,255,0.12);
  `;

  function makeBtn(text, onClick, style = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = `
      border: 1px solid rgba(255,255,255,0.18);
      background: rgba(255,255,255,0.1);
      color: #fff;
      border-radius: 12px;
      padding: 8px 10px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      transition: transform 0.08s ease, background 0.15s ease;
      ${style}
    `;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      audio?.unlock?.();
      onClick();
    }, { signal: ctx.signal });
    return b;
  }

  function makeSectionLabel(text) {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #cbd5e1;';
    return el;
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function renderBottleSvg() {
    bottleSvg.innerHTML = '';
    const col = BOTTLE_COLORS[state.colorIdx].fill;
    const defs = svgEl('defs');
    bottleSvg.appendChild(defs);
    const grad = svgEl('linearGradient', { id: 'wbsBottleGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    col.forEach((c, idx) => {
      grad.appendChild(svgEl('stop', {
        offset: `${Math.round((idx / Math.max(1, col.length - 1)) * 100)}%`,
        'stop-color': c,
      }));
    });
    defs.appendChild(grad);

    // Realistic 3D cylindrical lighting overlay!
    const cyl = svgEl('linearGradient', { id: 'wbsCyl', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    cyl.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#0f172a', 'stop-opacity': '0.26' }));
    cyl.appendChild(svgEl('stop', { offset: '12%', 'stop-color': '#ffffff', 'stop-opacity': '0.22' }));
    cyl.appendChild(svgEl('stop', { offset: '26%', 'stop-color': '#ffffff', 'stop-opacity': '0.46' }));
    cyl.appendChild(svgEl('stop', { offset: '36%', 'stop-color': '#ffffff', 'stop-opacity': '0.08' }));
    cyl.appendChild(svgEl('stop', { offset: '62%', 'stop-color': '#000000', 'stop-opacity': '0.03' }));
    cyl.appendChild(svgEl('stop', { offset: '86%', 'stop-color': '#0f172a', 'stop-opacity': '0.32' }));
    cyl.appendChild(svgEl('stop', { offset: '96%', 'stop-color': '#ffffff', 'stop-opacity': '0.18' }));
    cyl.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0f172a', 'stop-opacity': '0.38' }));
    defs.appendChild(cyl);

    // Brushed stainless-steel neck collar gradient!
    const steel = svgEl('linearGradient', { id: 'wbsSteel', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    steel.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#64748b' }));
    steel.appendChild(svgEl('stop', { offset: '24%', 'stop-color': '#f8fafc' }));
    steel.appendChild(svgEl('stop', { offset: '42%', 'stop-color': '#94a3b8' }));
    steel.appendChild(svgEl('stop', { offset: '68%', 'stop-color': '#e2e8f0' }));
    steel.appendChild(svgEl('stop', { offset: '88%', 'stop-color': '#475569' }));
    steel.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#334155' }));
    defs.appendChild(steel);

    // Soft vertical fade for the contact shadow
    const shadowGrad = svgEl('radialGradient', { id: 'wbsFloorShadow', cx: '50%', cy: '50%', r: '50%' });
    shadowGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#0f172a', 'stop-opacity': '0.42' }));
    shadowGrad.appendChild(svgEl('stop', { offset: '65%', 'stop-color': '#0f172a', 'stop-opacity': '0.16' }));
    shadowGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0f172a', 'stop-opacity': '0' }));
    defs.appendChild(shadowGrad);

    // Subtle matte bottom bounce shadow
    const vertShade = svgEl('linearGradient', { id: 'wbsVert', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    vertShade.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.16' }));
    vertShade.appendChild(svgEl('stop', { offset: '14%', 'stop-color': '#ffffff', 'stop-opacity': '0' }));
    vertShade.appendChild(svgEl('stop', { offset: '85%', 'stop-color': '#0f172a', 'stop-opacity': '0' }));
    vertShade.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0f172a', 'stop-opacity': '0.24' }));
    defs.appendChild(vertShade);

    // Shape dimensions
    let bw = 152;
    let bh = 286;
    let bx = 64;
    let by = 112;
    let rx = 30;
    if (state.shape === 'slim') {
      bw = 118; bh = 304; bx = 81; by = 96; rx = 24;
    } else if (state.shape === 'wide') {
      bw = 178; bh = 264; bx = 51; by = 132; rx = 36;
    } else if (state.shape === 'jug') {
      bw = 192; bh = 258; bx = 44; by = 140; rx = 40;
    }

    // Iconic Stanley tapered tumbler silhouette!
    if (state.shape === 'stanley') {
      const topW = 148;
      const midW = 146;
      const botW = 104;
      const topY = 104;
      const midY = 278;
      const botY = 400;
      const txL = 140 - topW / 2;
      const txR = 140 + topW / 2;
      const bxL = 140 - botW / 2;
      const bxR = 140 + botW / 2;

      // Soft studio floor shadow
      bottleSvg.appendChild(svgEl('ellipse', {
        cx: 140, cy: botY + 12, rx: 74, ry: 14,
        fill: 'url(#wbsFloorShadow)',
      }));

      // Iconic Stanley chunky comfort-grip side handle!
      bottleSvg.appendChild(svgEl('path', {
        d: `M ${txR - 4} ${topY + 46} C ${txR + 54} ${topY + 46}, ${txR + 56} ${topY + 154}, ${txR - 10} ${topY + 178}`,
        fill: 'none', stroke: '#0f172a', 'stroke-opacity': 0.28, 'stroke-width': 28, 'stroke-linecap': 'round',
      }));
      bottleSvg.appendChild(svgEl('path', {
        d: `M ${txR - 4} ${topY + 46} C ${txR + 52} ${topY + 46}, ${txR + 54} ${topY + 152}, ${txR - 10} ${topY + 176}`,
        fill: 'none', stroke: col[0], 'stroke-width': 22, 'stroke-linecap': 'round',
      }));
      // Soft matte rubber grip inlay inside handle!
      bottleSvg.appendChild(svgEl('path', {
        d: `M ${txR + 4} ${topY + 56} C ${txR + 44} ${topY + 58}, ${txR + 46} ${topY + 144}, ${txR - 4} ${topY + 166}`,
        fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.45, 'stroke-width': 7, 'stroke-linecap': 'round',
      }));

      // Main tapered tumbler body path
      const bodyPath = `M ${txL} ${topY} L ${txR} ${topY} L ${txR} ${midY} Q ${txR} ${midY + 24} ${bxR} ${midY + 34} L ${bxR} ${botY - 12} Q ${bxR} ${botY} ${bxR - 14} ${botY} L ${bxL + 14} ${botY} Q ${bxL} ${botY} ${bxL} ${botY - 12} L ${bxL} ${midY + 34} Q ${txL} ${midY + 24} ${txL} ${midY} Z`;

      // Clip path for drink liquid inside clear glass!
      const clipId = 'wbsStanleyClip';
      const clip = svgEl('clipPath', { id: clipId });
      clip.appendChild(svgEl('path', { d: bodyPath }));
      defs.appendChild(clip);

      if (state.clearGlass) {
        bottleSvg.appendChild(svgEl('path', {
          d: bodyPath,
          fill: '#ffffff',
          'fill-opacity': 0.24,
          stroke: 'rgba(255,255,255,0.75)',
          'stroke-width': 2.5,
        }));
      } else {
        bottleSvg.appendChild(svgEl('path', { d: bodyPath, fill: 'url(#wbsBottleGrad)' }));
      }

      // Visible Drink + Ice Cubes + Boba Pearls inside clear glass!
      const drink = DRINKS.find((d) => d.id === state.drinkId);
      if (state.clearGlass && drink && drink.colors.length > 0) {
        const dg = svgEl('linearGradient', { id: 'wbsDrinkGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
        dg.appendChild(svgEl('stop', { offset: '0%', 'stop-color': drink.colors[0], 'stop-opacity': 0.88 }));
        dg.appendChild(svgEl('stop', { offset: '100%', 'stop-color': drink.colors[1], 'stop-opacity': 0.94 }));
        defs.appendChild(dg);

        const liquidG = svgEl('g', { 'clip-path': `url(#${clipId})` });
        const liquidTop = topY + 62;
        liquidG.appendChild(svgEl('rect', {
          x: txL - 6, y: liquidTop, width: topW + 12, height: botY - liquidTop + 10,
          fill: 'url(#wbsDrinkGrad)',
        }));
        // Glossy meniscus rim on top of the drink!
        liquidG.appendChild(svgEl('ellipse', {
          cx: 140, cy: liquidTop, rx: topW * 0.52, ry: 8,
          fill: '#ffffff', 'fill-opacity': 0.42,
        }));
        // Floating translucent ice cubes!
        if (state.iceOn) {
          for (const ic of [
            { x: 108, y: liquidTop + 2, s: 24, r: -14 },
            { x: 138, y: liquidTop + 10, s: 22, r: 16 },
            { x: 162, y: liquidTop + 1, s: 20, r: -8 },
          ]) {
            liquidG.appendChild(svgEl('rect', {
              x: ic.x - ic.s / 2, y: ic.y - ic.s / 2, width: ic.s, height: ic.s, rx: 6,
              transform: `rotate(${ic.r} ${ic.x} ${ic.y})`,
              fill: '#ffffff', 'fill-opacity': 0.52, stroke: 'rgba(255,255,255,0.85)', 'stroke-width': 1.5,
            }));
          }
        }
        // Cute boba pearls at bottom!
        if (drink.boba) {
          for (let px = bxL + 16; px <= bxR - 16; px += 15) {
            for (const py of [botY - 12, botY - 26]) {
              liquidG.appendChild(svgEl('circle', {
                cx: px + (py % 28 === 0 ? 4 : -2), cy: py, r: 6.5,
                fill: '#29150e', stroke: '#4a2511', 'stroke-width': 1,
              }));
            }
          }
        }
        // Straw visible INSIDE the drink!
        liquidG.appendChild(svgEl('rect', {
          x: 133, y: topY, width: 14, height: botY - topY - 18, rx: 6,
          fill: '#f8fafc', 'fill-opacity': 0.42,
        }));
        bottleSvg.appendChild(liquidG);
      }

      bottleSvg.appendChild(svgEl('path', { d: bodyPath, fill: 'url(#wbsCyl)', 'fill-opacity': state.clearGlass ? 0.55 : 1 }));
      bottleSvg.appendChild(svgEl('path', { d: bodyPath, fill: 'url(#wbsVert)', 'fill-opacity': state.clearGlass ? 0.45 : 1 }));

      // Studio window specular reflections
      bottleSvg.appendChild(svgEl('rect', {
        x: txL + 20, y: topY + 24, width: 14, height: 152, rx: 7,
        fill: 'rgba(255,255,255,0.34)',
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: txL + 38, y: topY + 34, width: 4, height: 132, rx: 2,
        fill: 'rgba(255,255,255,0.22)',
      }));

      // Optional silicone boot shaped for tapered base!
      if (state.bootOn) {
        const bootPath = `M ${bxL - 3} ${botY - 46} L ${bxR + 3} ${botY - 46} L ${bxR + 2} ${botY - 8} Q ${bxR + 2} ${botY + 3} ${bxR - 12} ${botY + 3} L ${bxL + 12} ${botY + 3} Q ${bxL - 2} ${botY + 3} ${bxL - 2} ${botY - 8} Z`;
        bottleSvg.appendChild(svgEl('path', {
          d: bootPath, fill: state.bootColor, stroke: 'rgba(15,23,42,0.22)', 'stroke-width': 1.5,
        }));
        bottleSvg.appendChild(svgEl('path', {
          d: bootPath, fill: 'url(#wbsCyl)', 'fill-opacity': 0.65,
        }));
      }

      // Iconic brushed stainless-steel top rim band!
      bottleSvg.appendChild(svgEl('rect', {
        x: txL - 2, y: topY - 10, width: topW + 4, height: 16, rx: 6,
        fill: 'url(#wbsSteel)', stroke: 'rgba(15,23,42,0.25)', 'stroke-width': 1.4,
      }));

      // Translucent FlowState-style Stanley Lid!
      const lc = state.lidColor;
      bottleSvg.appendChild(svgEl('rect', {
        x: txL - 3, y: topY - 34, width: topW + 6, height: 26, rx: 9,
        fill: lc, 'fill-opacity': 0.88, stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.6,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: txL - 3, y: topY - 34, width: topW + 6, height: 26, rx: 9,
        fill: 'url(#wbsCyl)', 'fill-opacity': 0.55,
      }));
      // Top spinner knob
      bottleSvg.appendChild(svgEl('ellipse', {
        cx: 140, cy: topY - 33, rx: 46, ry: 7,
        fill: '#ffffff', 'fill-opacity': 0.55, stroke: 'rgba(15,23,42,0.18)', 'stroke-width': 1.2,
      }));
      // Tall reusable straw!
      bottleSvg.appendChild(svgEl('rect', {
        x: 133, y: 20, width: 14, height: topY - 46, rx: 6,
        fill: '#f8fafc', 'fill-opacity': 0.92, stroke: 'rgba(15,23,42,0.24)', 'stroke-width': 1.5,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: 136, y: 22, width: 3.5, height: topY - 50, rx: 1.5,
        fill: '#cbd5e1',
      }));

      // Cute Straw Topper!
      if (state.topper) {
        const tp = svgEl('text', {
          x: 140, y: 34, 'font-size': 34, 'text-anchor': 'middle',
        });
        tp.textContent = state.topper;
        bottleSvg.appendChild(tp);
      }

      // Dangling beaded handle charm!
      if (state.charm) {
        const cx = txR + 26;
        for (let b = 0; b < 5; b++) {
          bottleSvg.appendChild(svgEl('circle', {
            cx, cy: topY + 132 + b * 11, r: b % 2 === 0 ? 4.5 : 3.5,
            fill: b % 2 === 0 ? '#fef08a' : '#f472b6',
            stroke: 'rgba(15,23,42,0.2)', 'stroke-width': 1,
          }));
        }
        const ch = svgEl('text', {
          x: cx, y: topY + 206, 'font-size': 30, 'text-anchor': 'middle',
        });
        ch.textContent = state.charm;
        bottleSvg.appendChild(ch);
      }

      bottleTextEl.textContent = state.bottleText;
      bottleTextEl.style.color = state.textColor;
      bottleTextEl.style.top = '48%';
      bottleTextEl.style.transform = `translate(-50%, -50%) rotate(${state.textRot}deg)`;
      bottleTextEl.style.fontSize = state.textRot === 0 ? '21px' : '26px';
      return;
    }

    // Iconic Owala FreeSip style!
    if (state.shape === 'owala') {
      const ow = 148;
      const oh = 278;
      const ox = 140 - ow / 2;
      const oy = 122;

      // Floor contact shadow
      bottleSvg.appendChild(svgEl('ellipse', {
        cx: 140, cy: oy + oh + 10, rx: ow * 0.54, ry: 15,
        fill: 'url(#wbsFloorShadow)',
      }));

      // Body clip for clear glass + drinks
      const owClip = svgEl('clipPath', { id: 'wbsOwalaClip' });
      owClip.appendChild(svgEl('rect', { x: ox, y: oy, width: ow, height: oh, rx: 32 }));
      defs.appendChild(owClip);

      if (state.clearGlass) {
        bottleSvg.appendChild(svgEl('rect', {
          x: ox, y: oy, width: ow, height: oh, rx: 32,
          fill: '#ffffff', 'fill-opacity': 0.24, stroke: 'rgba(255,255,255,0.75)', 'stroke-width': 2.5,
        }));
        const drink = DRINKS.find((d) => d.id === state.drinkId);
        if (drink && drink.colors.length > 0) {
          const dg = svgEl('linearGradient', { id: 'wbsDrinkGradOw', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
          dg.appendChild(svgEl('stop', { offset: '0%', 'stop-color': drink.colors[0], 'stop-opacity': 0.88 }));
          dg.appendChild(svgEl('stop', { offset: '100%', 'stop-color': drink.colors[1], 'stop-opacity': 0.94 }));
          defs.appendChild(dg);
          const lg = svgEl('g', { 'clip-path': 'url(#wbsOwalaClip)' });
          const lt = oy + 58;
          lg.appendChild(svgEl('rect', { x: ox - 4, y: lt, width: ow + 8, height: oh, fill: 'url(#wbsDrinkGradOw)' }));
          lg.appendChild(svgEl('ellipse', { cx: 140, cy: lt, rx: ow * 0.5, ry: 7, fill: '#ffffff', 'fill-opacity': 0.42 }));
          if (state.iceOn) {
            for (const ic of [
              { x: 112, y: lt + 2, s: 22, r: -14 },
              { x: 140, y: lt + 10, s: 20, r: 16 },
              { x: 166, y: lt + 2, s: 18, r: -8 },
            ]) {
              lg.appendChild(svgEl('rect', {
                x: ic.x - ic.s / 2, y: ic.y - ic.s / 2, width: ic.s, height: ic.s, rx: 6,
                transform: `rotate(${ic.r} ${ic.x} ${ic.y})`,
                fill: '#ffffff', 'fill-opacity': 0.52, stroke: 'rgba(255,255,255,0.85)', 'stroke-width': 1.5,
              }));
            }
          }
          bottleSvg.appendChild(lg);
        }
      } else {
        bottleSvg.appendChild(svgEl('rect', { x: ox, y: oy, width: ow, height: oh, rx: 32, fill: 'url(#wbsBottleGrad)' }));
      }
      bottleSvg.appendChild(svgEl('rect', { x: ox, y: oy, width: ow, height: oh, rx: 32, fill: 'url(#wbsCyl)', 'fill-opacity': state.clearGlass ? 0.55 : 1 }));
      bottleSvg.appendChild(svgEl('rect', { x: ox, y: oy, width: ow, height: oh, rx: 32, fill: 'url(#wbsVert)', 'fill-opacity': state.clearGlass ? 0.45 : 1 }));

      // Iconic Owala carry-loop arch + two-tone dome lid + front push button!
      bottleSvg.appendChild(svgEl('path', {
        d: `M 102 ${oy - 22} C 102 ${oy - 72}, 178 ${oy - 72}, 178 ${oy - 22}`,
        fill: 'none', stroke: state.bootColor, 'stroke-width': 14, 'stroke-linecap': 'round',
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: ox + 6, y: oy - 36, width: ow - 12, height: 42, rx: 18,
        fill: state.lidColor, stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.8,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: ox + 6, y: oy - 36, width: ow - 12, height: 42, rx: 18,
        fill: 'url(#wbsCyl)', 'fill-opacity': 0.55,
      }));
      // Bright signature front flip button!
      bottleSvg.appendChild(svgEl('rect', {
        x: 124, y: oy - 18, width: 32, height: 18, rx: 9,
        fill: '#facc15', stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.6,
      }));

      // Silicone boot
      if (state.bootOn) {
        bottleSvg.appendChild(svgEl('rect', {
          x: ox - 3, y: oy + oh - 46, width: ow + 6, height: 50, rx: 20,
          fill: state.bootColor, stroke: 'rgba(15,23,42,0.22)', 'stroke-width': 1.5,
        }));
      }

      // Dangling charm on Owala loop!
      if (state.charm) {
        for (let b = 0; b < 3; b++) {
          bottleSvg.appendChild(svgEl('circle', {
            cx: 188, cy: oy - 18 + b * 11, r: 4,
            fill: b % 2 === 0 ? '#fef08a' : '#f472b6',
          }));
        }
        const ch = svgEl('text', { x: 188, y: oy + 28, 'font-size': 28, 'text-anchor': 'middle' });
        ch.textContent = state.charm;
        bottleSvg.appendChild(ch);
      }

      bottleTextEl.textContent = state.bottleText;
      bottleTextEl.style.color = state.textColor;
      bottleTextEl.style.top = '58%';
      bottleTextEl.style.transform = `translate(-50%, -50%) rotate(${state.textRot}deg)`;
      bottleTextEl.style.fontSize = state.textRot === 0 ? '21px' : '26px';
      return;
    }

    bottleTextEl.style.top = '63%';

    // Realistic floor contact shadow right beneath the bottle!
    bottleSvg.appendChild(svgEl('ellipse', {
      cx: 140, cy: by + bh + 10, rx: bw * 0.56, ry: 16,
      fill: 'url(#wbsFloorShadow)',
    }));

    // Jug handle with 3D highlight & shadow
    if (state.shape === 'jug') {
      bottleSvg.appendChild(svgEl('path', {
        d: `M ${bx + bw - 8} ${by + 58} C ${bx + bw + 44} ${by + 58}, ${bx + bw + 44} ${by + 168}, ${bx + bw - 8} ${by + 168}`,
        fill: 'none', stroke: '#0f172a', 'stroke-opacity': 0.28, 'stroke-width': 24, 'stroke-linecap': 'round',
      }));
      bottleSvg.appendChild(svgEl('path', {
        d: `M ${bx + bw - 8} ${by + 58} C ${bx + bw + 42} ${by + 58}, ${bx + bw + 42} ${by + 166}, ${bx + bw - 8} ${by + 166}`,
        fill: 'none', stroke: col[0], 'stroke-width': 19, 'stroke-linecap': 'round',
      }));
      bottleSvg.appendChild(svgEl('path', {
        d: `M ${bx + bw - 4} ${by + 62} C ${bx + bw + 32} ${by + 62}, ${bx + bw + 32} ${by + 162}, ${bx + bw - 4} ${by + 162}`,
        fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.35, 'stroke-width': 5, 'stroke-linecap': 'round',
      }));
    }

    // Brushed stainless-steel neck collar!
    const neckW = Math.min(92, bw * 0.62);
    const neckX = 140 - neckW / 2;
    bottleSvg.appendChild(svgEl('rect', {
      x: neckX, y: by - 22, width: neckW, height: 32, rx: 10,
      fill: 'url(#wbsSteel)', stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.5,
    }));
    // Subtle collar thread rings
    bottleSvg.appendChild(svgEl('line', {
      x1: neckX + 4, y1: by - 12, x2: neckX + neckW - 4, y2: by - 12,
      stroke: 'rgba(15,23,42,0.2)', 'stroke-width': 1.5,
    }));
    bottleSvg.appendChild(svgEl('line', {
      x1: neckX + 4, y1: by - 6, x2: neckX + neckW - 4, y2: by - 6,
      stroke: 'rgba(255,255,255,0.45)', 'stroke-width': 1.5,
    }));

    // Main bottle body with 3D cylindrical & vertical shading (supports Clear Glass + Drinks!)
    const nonStanleyClipId = 'wbsBodyClip';
    const nsClip = svgEl('clipPath', { id: nonStanleyClipId });
    nsClip.appendChild(svgEl('rect', { x: bx, y: by, width: bw, height: bh, rx }));
    defs.appendChild(nsClip);

    if (state.clearGlass) {
      bottleSvg.appendChild(svgEl('rect', {
        x: bx, y: by, width: bw, height: bh, rx,
        fill: '#ffffff', 'fill-opacity': 0.24,
        stroke: 'rgba(255,255,255,0.75)', 'stroke-width': 2.5,
      }));
      const drink = DRINKS.find((d) => d.id === state.drinkId);
      if (drink && drink.colors.length > 0) {
        const dg = svgEl('linearGradient', { id: 'wbsDrinkGradNS', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
        dg.appendChild(svgEl('stop', { offset: '0%', 'stop-color': drink.colors[0], 'stop-opacity': 0.88 }));
        dg.appendChild(svgEl('stop', { offset: '100%', 'stop-color': drink.colors[1], 'stop-opacity': 0.94 }));
        defs.appendChild(dg);

        const liquidG = svgEl('g', { 'clip-path': `url(#${nonStanleyClipId})` });
        const liquidTop = by + 64;
        liquidG.appendChild(svgEl('rect', {
          x: bx - 4, y: liquidTop, width: bw + 8, height: bh,
          fill: 'url(#wbsDrinkGradNS)',
        }));
        liquidG.appendChild(svgEl('ellipse', {
          cx: 140, cy: liquidTop, rx: bw * 0.5, ry: 8,
          fill: '#ffffff', 'fill-opacity': 0.42,
        }));
        if (state.iceOn) {
          for (const ic of [
            { x: 112, y: liquidTop + 2, s: 22, r: -12 },
            { x: 140, y: liquidTop + 10, s: 20, r: 16 },
            { x: 166, y: liquidTop + 2, s: 18, r: -6 },
          ]) {
            liquidG.appendChild(svgEl('rect', {
              x: ic.x - ic.s / 2, y: ic.y - ic.s / 2, width: ic.s, height: ic.s, rx: 6,
              transform: `rotate(${ic.r} ${ic.x} ${ic.y})`,
              fill: '#ffffff', 'fill-opacity': 0.52, stroke: 'rgba(255,255,255,0.85)', 'stroke-width': 1.5,
            }));
          }
        }
        if (drink.boba) {
          for (let px = bx + 18; px <= bx + bw - 18; px += 15) {
            for (const py of [by + bh - 16, by + bh - 30]) {
              liquidG.appendChild(svgEl('circle', {
                cx: px + (py % 28 === 0 ? 4 : -2), cy: py, r: 6,
                fill: '#29150e', stroke: '#4a2511', 'stroke-width': 1,
              }));
            }
          }
        }
        bottleSvg.appendChild(liquidG);
      }
    } else {
      bottleSvg.appendChild(svgEl('rect', {
        x: bx, y: by, width: bw, height: bh, rx,
        fill: 'url(#wbsBottleGrad)',
      }));
    }
    bottleSvg.appendChild(svgEl('rect', {
      x: bx, y: by, width: bw, height: bh, rx,
      fill: 'url(#wbsCyl)', 'fill-opacity': state.clearGlass ? 0.55 : 1,
    }));
    bottleSvg.appendChild(svgEl('rect', {
      x: bx, y: by, width: bw, height: bh, rx,
      fill: 'url(#wbsVert)', 'fill-opacity': state.clearGlass ? 0.45 : 1,
    }));

    // Curved shoulder rim highlight
    bottleSvg.appendChild(svgEl('ellipse', {
      cx: 140, cy: by + 7, rx: bw * 0.42, ry: 7,
      fill: 'rgba(255,255,255,0.22)',
    }));

    // Dual studio window reflection strips!
    bottleSvg.appendChild(svgEl('rect', {
      x: bx + bw * 0.14, y: by + 26, width: 14, height: bh - 86, rx: 7,
      fill: 'rgba(255,255,255,0.34)',
    }));
    bottleSvg.appendChild(svgEl('rect', {
      x: bx + bw * 0.25, y: by + 38, width: 4, height: bh - 110, rx: 2,
      fill: 'rgba(255,255,255,0.22)',
    }));

    // Realistic Curved Silicone Boot at bottom!
    if (state.bootOn) {
      bottleSvg.appendChild(svgEl('rect', {
        x: bx - 4, y: by + bh - 48, width: bw + 8, height: 52, rx: 20,
        fill: state.bootColor,
        stroke: 'rgba(15,23,42,0.22)',
        'stroke-width': 1.5,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: bx - 4, y: by + bh - 48, width: bw + 8, height: 52, rx: 20,
        fill: 'url(#wbsCyl)', 'fill-opacity': 0.72,
      }));
      // Boot top lip ridge
      bottleSvg.appendChild(svgEl('line', {
        x1: bx - 1, y1: by + bh - 46, x2: bx + bw + 1, y2: by + bh - 46,
        stroke: 'rgba(255,255,255,0.55)', 'stroke-width': 2.5,
      }));
    }

    // Lid styles with realistic grip ridges & cylindrical lighting!
    const lc = state.lidColor;
    const lidY = by - 54;
    if (state.lidStyle === 'straw') {
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 6, y: lidY + 14, width: neckW + 12, height: 32, rx: 10,
        fill: lc, stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.8,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 6, y: lidY + 14, width: neckW + 12, height: 32, rx: 10,
        fill: 'url(#wbsCyl)', 'fill-opacity': 0.65,
      }));
      // Flip straw with inner depth
      bottleSvg.appendChild(svgEl('rect', {
        x: 132, y: lidY - 24, width: 16, height: 42, rx: 6,
        fill: '#f8fafc', stroke: 'rgba(15,23,42,0.22)', 'stroke-width': 1.5,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: 135, y: lidY - 22, width: 4, height: 36, rx: 2,
        fill: '#cbd5e1',
      }));
    } else if (state.lidStyle === 'loop') {
      bottleSvg.appendChild(svgEl('path', {
        d: `M 110 ${lidY + 16} C 110 ${lidY - 30}, 170 ${lidY - 30}, 170 ${lidY + 16}`,
        fill: 'none', stroke: '#0f172a', 'stroke-opacity': 0.25, 'stroke-width': 16, 'stroke-linecap': 'round',
      }));
      bottleSvg.appendChild(svgEl('path', {
        d: `M 110 ${lidY + 16} C 110 ${lidY - 30}, 170 ${lidY - 30}, 170 ${lidY + 16}`,
        fill: 'none', stroke: lc, 'stroke-width': 12, 'stroke-linecap': 'round',
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 6, y: lidY + 14, width: neckW + 12, height: 32, rx: 10,
        fill: lc, stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.8,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 6, y: lidY + 14, width: neckW + 12, height: 32, rx: 10,
        fill: 'url(#wbsCyl)', 'fill-opacity': 0.65,
      }));
    } else if (state.lidStyle === 'chug') {
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 8, y: lidY + 16, width: neckW + 16, height: 30, rx: 8,
        fill: lc, stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.8,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 8, y: lidY + 16, width: neckW + 16, height: 30, rx: 8,
        fill: 'url(#wbsCyl)', 'fill-opacity': 0.65,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: 120, y: lidY - 6, width: 40, height: 26, rx: 10,
        fill: lc, stroke: 'rgba(15,23,42,0.32)', 'stroke-width': 1.8,
      }));
    } else {
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 6, y: lidY + 12, width: neckW + 12, height: 34, rx: 14,
        fill: lc, stroke: 'rgba(15,23,42,0.28)', 'stroke-width': 1.8,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: neckX - 6, y: lidY + 12, width: neckW + 12, height: 34, rx: 14,
        fill: 'url(#wbsCyl)', 'fill-opacity': 0.65,
      }));
      bottleSvg.appendChild(svgEl('rect', {
        x: 108, y: lidY + 2, width: 64, height: 14, rx: 7,
        fill: '#ffffff', 'fill-opacity': 0.88,
      }));
    }

    // Knurled grip lines on the lid for realistic texture!
    for (let gx = neckX + 8; gx < neckX + neckW - 6; gx += 9) {
      bottleSvg.appendChild(svgEl('line', {
        x1: gx, y1: lidY + 20, x2: gx, y2: lidY + 40,
        stroke: 'rgba(255,255,255,0.22)', 'stroke-width': 1.5,
      }));
    }

    bottleTextEl.textContent = state.bottleText;
    bottleTextEl.style.color = state.textColor;
    bottleTextEl.style.transform = `translate(-50%, -50%) rotate(${state.textRot}deg)`;
    bottleTextEl.style.fontSize = state.textRot === 0 ? '22px' : '28px';
  }

  function renderGems() {
    gemLayer.innerHTML = '';
    for (const g of state.gems) {
      const el = document.createElement('div');
      el.style.cssText = `
        position: absolute;
        left: ${g.x}px;
        top: ${g.y}px;
        width: ${g.s}px;
        height: ${g.s}px;
        border-radius: 50%;
        transform: translate(-50%, -50%);
        background: radial-gradient(circle at 32% 30%, #ffffff 0%, ${g.c} 48%, rgba(15,23,42,0.45) 100%);
        box-shadow: 0 1px 4px rgba(15,23,42,0.35), 0 0 6px ${g.c};
        pointer-events: none;
      `;
      gemLayer.appendChild(el);
    }
  }

  function renderStickers() {
    stickerLayer.innerHTML = '';
    for (const st of state.stickers) {
      const el = document.createElement('div');
      el.textContent = st.emoji;
      const isSel = st.id === state.selectedStickerId;
      el.style.cssText = `
        position: absolute;
        left: ${st.x}px;
        top: ${st.y}px;
        font-size: ${st.size}px;
        transform: translate(-50%, -50%) rotate(${st.rot}deg);
        cursor: grab;
        line-height: 1;
        filter: drop-shadow(0 4px 8px rgba(0,0,0,0.22));
        outline: ${isSel ? '2px dashed #fef08a' : 'none'};
        border-radius: 10px;
        padding: 2px;
        touch-action: none;
      `;

      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        audio?.unlock?.();
        state.selectedStickerId = st.id;
        // Highlight selected sticker in place without destroying `el`!
        for (const child of stickerLayer.children) {
          child.style.outline = 'none';
        }
        el.style.outline = '2px dashed #fef08a';
        el.style.cursor = 'grabbing';
        renderStickerControls();

        const startX = e.clientX;
        const startY = e.clientY;
        const origX = st.x;
        const origY = st.y;

        function onMove(mv) {
          st.x = Math.max(20, Math.min(260, origX + (mv.clientX - startX)));
          st.y = Math.max(60, Math.min(410, origY + (mv.clientY - startY)));
          el.style.left = `${st.x}px`;
          el.style.top = `${st.y}px`;
        }
        function onUp() {
          el.style.cursor = 'grab';
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        }
        window.addEventListener('pointermove', onMove, { signal: ctx.signal });
        window.addEventListener('pointerup', onUp, { signal: ctx.signal });
      }, { signal: ctx.signal });

      stickerLayer.appendChild(el);
    }
  }

  function renderStickerControls() {
    stickerControls.innerHTML = '';
    const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
    if (!sel) {
      stickerControls.style.display = 'none';
      return;
    }
    stickerControls.style.display = 'flex';
    stickerControls.append(
      makeBtn('➖', () => { sel.size = Math.max(22, sel.size - 8); renderStickers(); }),
      makeBtn('➕', () => { sel.size = Math.min(92, sel.size + 8); renderStickers(); }),
      makeBtn('↺', () => { sel.rot -= 18; renderStickers(); }),
      makeBtn('↻', () => { sel.rot += 18; renderStickers(); }),
      makeBtn('🗑', () => {
        state.stickers = state.stickers.filter((s) => s.id !== sel.id);
        state.selectedStickerId = null;
        renderStickers();
        renderStickerControls();
      }, 'background: rgba(239,68,68,0.6);')
    );
  }

  function renderTabs() {
    tabBar.innerHTML = '';
    const tabs = [
      { id: 'bottle', label: 'Bottle' },
      { id: 'drink', label: 'Drink' },
      { id: 'lid', label: 'Lid' },
      { id: 'bg', label: 'BG' },
      { id: 'stickers', label: 'Stickers' },
    ];
    for (const t of tabs) {
      const active = state.activeTab === t.id;
      tabBar.appendChild(makeBtn(t.label, () => {
        state.activeTab = t.id;
        renderTabs();
        renderPanelBody();
      }, active ? 'background: #f472b6; border-color: #fbcfe8; color: #0f172a;' : 'font-size: 11px; padding: 7px 4px;'));
    }
  }

  function renderPanelBody() {
    panelBody.innerHTML = '';
    if (state.activeTab === 'bottle') {
      panelBody.appendChild(makeSectionLabel('Bottle Shape'));
      const shapeGrid = document.createElement('div');
      shapeGrid.style.cssText = 'display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px;';
      for (const sh of BOTTLE_SHAPES) {
        const active = state.shape === sh.id;
        shapeGrid.appendChild(makeBtn(sh.label, () => {
          state.shape = sh.id;
          playPop(520);
          renderBottleSvg();
          renderPanelBody();
        }, active ? 'background: #ec4899; border-color: #fbcfe8;' : ''));
      }
      panelBody.appendChild(shapeGrid);

      panelBody.appendChild(makeSectionLabel('Bottle Color & Ombre'));
      const colorGrid = document.createElement('div');
      colorGrid.style.cssText = 'display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;';
      BOTTLE_COLORS.forEach((c, idx) => {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.title = c.name;
        const grad = `linear-gradient(135deg, ${c.fill.join(', ')})`;
        sw.style.cssText = `
          height: 36px;
          border-radius: 10px;
          background: ${grad};
          border: ${state.colorIdx === idx ? '3px solid #fef08a' : '2px solid rgba(255,255,255,0.22)'};
          cursor: pointer;
        `;
        sw.addEventListener('click', () => {
          audio?.unlock?.();
          state.colorIdx = idx;
          playPop(580);
          renderBottleSvg();
          renderPanelBody();
        }, { signal: ctx.signal });
        colorGrid.appendChild(sw);
      });
      panelBody.appendChild(colorGrid);

      panelBody.appendChild(makeSectionLabel('Your Name on Bottle'));
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 12;
      input.placeholder = 'e.g. STELLA';
      input.value = state.bottleText;
      input.style.cssText = `
        border-radius: 10px;
        border: 1px solid rgba(255,255,255,0.25);
        background: rgba(255,255,255,0.12);
        color: #fff;
        padding: 8px 12px;
        font-size: 14px;
        font-weight: 700;
        outline: none;
      `;
      input.addEventListener('input', () => {
        state.bottleText = input.value.toUpperCase();
        renderBottleSvg();
      }, { signal: ctx.signal });
      panelBody.appendChild(input);

      panelBody.appendChild(makeSectionLabel('Name Direction'));
      const rotRow = document.createElement('div');
      rotRow.style.cssText = 'display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;';
      for (const r of [
        { deg: -90, label: '↑ Up' },
        { deg: 0, label: '→ Across' },
        { deg: 90, label: '↓ Down' },
      ]) {
        const active = state.textRot === r.deg;
        rotRow.appendChild(makeBtn(r.label, () => {
          state.textRot = r.deg;
          playPop(580);
          renderBottleSvg();
          renderPanelBody();
        }, active ? 'background: #ec4899; border-color: #fbcfe8;' : 'font-size: 12px; padding: 7px 4px;'));
      }
      panelBody.appendChild(rotRow);
    } else if (state.activeTab === 'drink') {
      panelBody.appendChild(makeSectionLabel('Clear Glass Mode'));
      panelBody.appendChild(makeBtn(state.clearGlass ? 'Clear Glass: ON ✅' : 'Clear Glass: OFF', () => {
        state.clearGlass = !state.clearGlass;
        playPop(560);
        renderBottleSvg();
        renderPanelBody();
      }, state.clearGlass ? 'background: rgba(56,189,248,0.5); border-color: #bae6fd;' : ''));

      panelBody.appendChild(makeSectionLabel('Pick a Drink'));
      const dGrid = document.createElement('div');
      dGrid.style.cssText = 'display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;';
      for (const d of DRINKS) {
        const active = state.drinkId === d.id;
        const swatchBg = d.colors.length
          ? `linear-gradient(135deg, ${d.colors[0]}, ${d.colors[1]})`
          : 'rgba(255,255,255,0.14)';
        const textCol = d.id === 'empty' || d.id === 'berry' ? '#ffffff' : '#0f172a';
        dGrid.appendChild(makeBtn(d.label, () => {
          state.drinkId = d.id;
          state.clearGlass = true;
          playPop(600);
          renderBottleSvg();
          renderPanelBody();
        }, `background: ${swatchBg}; color: ${textCol}; border: ${active ? '3px solid #fef08a' : '2px solid rgba(255,255,255,0.28)'};`));
      }
      panelBody.appendChild(dGrid);

      panelBody.appendChild(makeSectionLabel('Ice Cubes'));
      panelBody.appendChild(makeBtn(state.iceOn ? '🧊 Ice: ON' : 'Ice: OFF', () => {
        state.iceOn = !state.iceOn;
        playPop(520);
        renderBottleSvg();
        renderPanelBody();
      }, state.iceOn ? 'background: rgba(56,189,248,0.45);' : ''));
    } else if (state.activeTab === 'lid') {
      panelBody.appendChild(makeSectionLabel('Lid Style'));
      const lidGrid = document.createElement('div');
      lidGrid.style.cssText = 'display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;';
      for (const ls of LID_STYLES) {
        const active = state.lidStyle === ls.id;
        lidGrid.appendChild(makeBtn(ls.label, () => {
          state.lidStyle = ls.id;
          playPop(600);
          renderBottleSvg();
          renderPanelBody();
        }, active ? 'background: #ec4899; border-color: #fbcfe8;' : ''));
      }
      panelBody.appendChild(lidGrid);

      panelBody.appendChild(makeSectionLabel('Lid Color'));
      const lcGrid = document.createElement('div');
      lcGrid.style.cssText = 'display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;';
      for (const lc of LID_COLORS) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.style.cssText = `
          height: 36px;
          border-radius: 10px;
          background: ${lc};
          border: ${state.lidColor === lc ? '3px solid #fef08a' : '2px solid rgba(255,255,255,0.22)'};
          cursor: pointer;
        `;
        sw.addEventListener('click', () => {
          audio?.unlock?.();
          state.lidColor = lc;
          playPop(620);
          renderBottleSvg();
          renderPanelBody();
        }, { signal: ctx.signal });
        lcGrid.appendChild(sw);
      }
      panelBody.appendChild(lcGrid);

      panelBody.appendChild(makeSectionLabel('Bottom Boot'));
      panelBody.appendChild(makeBtn(state.bootOn ? 'Boot: ON ✅' : 'Boot: OFF', () => {
        state.bootOn = !state.bootOn;
        playPop(500);
        renderBottleSvg();
        renderPanelBody();
      }, state.bootOn ? 'background: rgba(34,197,94,0.45);' : ''));

      const bcGrid = document.createElement('div');
      bcGrid.style.cssText = 'display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;';
      for (const bc of LID_COLORS) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.style.cssText = `
          height: 30px;
          border-radius: 10px;
          background: ${bc};
          border: ${state.bootColor === bc ? '3px solid #fef08a' : '2px solid rgba(255,255,255,0.22)'};
          cursor: pointer;
        `;
        sw.addEventListener('click', () => {
          audio?.unlock?.();
          state.bootOn = true;
          state.bootColor = bc;
          playPop(520);
          renderBottleSvg();
          renderPanelBody();
        }, { signal: ctx.signal });
        bcGrid.appendChild(sw);
      }
      panelBody.appendChild(bcGrid);
    } else if (state.activeTab === 'bg') {
      panelBody.appendChild(makeSectionLabel('Background Vibe'));
      const bgGrid = document.createElement('div');
      bgGrid.style.cssText = 'display: flex; flex-direction: column; gap: 8px;';
      BACKGROUNDS.forEach((bg, idx) => {
        const b = makeBtn(bg.name, () => {
          state.bgIdx = idx;
          stage.style.background = bg.css;
          playPop(560);
          renderPanelBody();
        }, `background: ${bg.css}; color: ${idx === 4 ? '#ffffff' : '#0f172a'}; border: ${state.bgIdx === idx ? '3px solid #fef08a' : '2px solid rgba(255,255,255,0.28)'}; text-align: left;`);
        bgGrid.appendChild(b);
      });
      panelBody.appendChild(bgGrid);
    } else {
      panelBody.appendChild(makeSectionLabel('Handle Charm'));
      const chGrid = document.createElement('div');
      chGrid.style.cssText = 'display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px;';
      for (const ch of CHARMS) {
        const active = state.charm === ch;
        chGrid.appendChild(makeBtn(ch || 'None', () => {
          state.charm = ch;
          playPop(620);
          renderBottleSvg();
          renderPanelBody();
        }, active ? 'background: #ec4899; border-color: #fbcfe8; font-size: 18px; padding: 5px;' : 'font-size: 16px; padding: 5px;'));
      }
      panelBody.appendChild(chGrid);

      panelBody.appendChild(makeSectionLabel('Straw Topper (Stanley)'));
      const tpGrid = document.createElement('div');
      tpGrid.style.cssText = 'display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px;';
      for (const tp of TOPPERS) {
        const active = state.topper === tp;
        tpGrid.appendChild(makeBtn(tp || 'None', () => {
          state.topper = tp;
          playPop(640);
          renderBottleSvg();
          renderPanelBody();
        }, active ? 'background: #ec4899; border-color: #fbcfe8; font-size: 18px; padding: 5px;' : 'font-size: 16px; padding: 5px;'));
      }
      panelBody.appendChild(tpGrid);

      panelBody.appendChild(makeSectionLabel('Bedazzle Gem Brush'));
      panelBody.appendChild(makeBtn(state.gemBrush ? '💎 Gem Brush: ON (Paint!)' : '💎 Gem Brush: OFF', () => {
        state.gemBrush = !state.gemBrush;
        playPop(680);
        renderPanelBody();
      }, state.gemBrush ? 'background: linear-gradient(135deg, #f472b6, #a855f7); border-color: #fef08a;' : ''));
      const gcRow = document.createElement('div');
      gcRow.style.cssText = 'display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px;';
      for (const gc of GEM_COLORS) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.style.cssText = `
          height: 28px;
          border-radius: 50%;
          background: radial-gradient(circle at 32% 30%, #ffffff 0%, ${gc} 55%, rgba(15,23,42,0.35) 100%);
          border: ${state.gemColor === gc ? '3px solid #fef08a' : '2px solid rgba(255,255,255,0.28)'};
          cursor: pointer;
        `;
        sw.addEventListener('click', () => {
          audio?.unlock?.();
          state.gemColor = gc;
          state.gemBrush = true;
          playPop(700);
          renderPanelBody();
        }, { signal: ctx.signal });
        gcRow.appendChild(sw);
      }
      panelBody.appendChild(gcRow);

      panelBody.appendChild(makeSectionLabel('Bedazzle Gems & Stickers (Drag!)'));
      const sGrid = document.createElement('div');
      sGrid.style.cssText = 'display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px;';
      for (const emoji of STICKERS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = emoji;
        b.style.cssText = `
          font-size: 24px;
          padding: 6px;
          border-radius: 10px;
          border: 1px solid rgba(255,255,255,0.18);
          background: rgba(255,255,255,0.1);
          cursor: pointer;
        `;
        b.addEventListener('click', () => {
          audio?.unlock?.();
          if (state.stickers.length >= 80) return;
          const st = {
            id: state.nextStickerId++,
            emoji,
            x: rand(100, 180),
            y: rand(165, 310),
            size: 46,
            rot: rand(-18, 18),
          };
          state.stickers.push(st);
          state.selectedStickerId = st.id;
          playPop(680);
          renderStickers();
          renderStickerControls();
        }, { signal: ctx.signal });
        sGrid.appendChild(b);
      }
      panelBody.appendChild(sGrid);
    }
  }

  function randomize() {
    state.shape = BOTTLE_SHAPES[Math.floor(Math.random() * BOTTLE_SHAPES.length)].id;
    state.colorIdx = Math.floor(Math.random() * BOTTLE_COLORS.length);
    state.lidStyle = LID_STYLES[Math.floor(Math.random() * LID_STYLES.length)].id;
    state.lidColor = LID_COLORS[Math.floor(Math.random() * LID_COLORS.length)];
    state.bootColor = LID_COLORS[Math.floor(Math.random() * LID_COLORS.length)];
    state.bgIdx = Math.floor(Math.random() * BACKGROUNDS.length);
    stage.style.background = BACKGROUNDS[state.bgIdx].css;
    state.stickers = [];
    for (let i = 0; i < 6; i++) {
      state.stickers.push({
        id: state.nextStickerId++,
        emoji: STICKERS[Math.floor(Math.random() * STICKERS.length)],
        x: rand(96, 184),
        y: rand(155, 330),
        size: rand(36, 56),
        rot: rand(-22, 22),
      });
    }
    state.selectedStickerId = null;
    playPop(660);
    renderBottleSvg();
    renderStickers();
    renderStickerControls();
    renderPanelBody();
  }

  function reset() {
    state.stickers = [];
    state.gems = [];
    state.selectedStickerId = null;
    state.bottleText = '';
    renderBottleSvg();
    renderGems();
    renderStickers();
    renderStickerControls();
    renderPanelBody();
  }

  // Paint sparkling rhinestones right on the bottle when Gem Brush is ON!
  function addGemAtEvent(e) {
    if (!state.gemBrush || state.gems.length >= 120) return;
    const rect = bottleWrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 45 || x > 235 || y < 85 || y > 410) return;
    const last = state.gems[state.gems.length - 1];
    if (last && Math.hypot(last.x - x, last.y - y) < 20) return;
    state.gems.push({ x, y, c: state.gemColor, s: rand(18, 26) });
    renderGems();
    playPop(rand(620, 900));
  }

  stickerLayer.addEventListener('pointerdown', (e) => {
    if (!state.gemBrush) return;
    e.stopPropagation();
    audio?.unlock?.();
    addGemAtEvent(e);
    function onPaint(mv) {
      addGemAtEvent(mv);
    }
    function onDone() {
      window.removeEventListener('pointermove', onPaint);
      window.removeEventListener('pointerup', onDone);
    }
    window.addEventListener('pointermove', onPaint, { signal: ctx.signal });
    window.addEventListener('pointerup', onDone, { signal: ctx.signal });
  }, { signal: ctx.signal });

  actionRow.append(
    makeBtn('🎲 Surprise Me', randomize, 'flex: 1; background: linear-gradient(135deg, #f472b6, #a855f7);'),
    makeBtn('🧹 Clear', reset, 'background: rgba(239,68,68,0.45);')
  );

  stage.addEventListener('pointerdown', () => {
    state.selectedStickerId = null;
    renderStickers();
    renderStickerControls();
  }, { signal: ctx.signal });

  stage.style.background = BACKGROUNDS[state.bgIdx].css;
  bottleWrap.append(bottleSvg, gemLayer, bottleTextEl, stickerLayer);
  stage.append(bottleWrap, stickerControls);
  panel.append(tabBar, panelBody, actionRow);
  root.append(stage, panel);
  container.appendChild(root);

  renderBottleSvg();
  renderTabs();
  renderPanelBody();
  renderStickers();
  renderStickerControls();

  return {
    reset,
    destroy() {
      root.remove();
      ctx.canvas.style.display = prevCanvasDisplay;
    },
  };
}
