import './style.css';
import {
  STANDARD_SIDES,
  MIN_SIDES,
  MAX_SIDES,
  MAX_TOTAL_DICE,
  MIN_MODIFIER,
  MAX_MODIFIER,
  ROLL_ANIM_MS,
  QUICK_ROLLS,
  createDefaultConfig,
  cloneConfig,
  validateConfig,
  formatFormula,
  formatPoolFormula,
  formatModifier,
  executeRoll,
  pushHistory,
  summarizeFaces,
  loadFavorites,
  saveFavorites,
} from './logic.js';

export const meta = {
  id: 'dice-roller',
  name: 'Dice Roller',
  icon: '🎲',
  blurb: 'Roll one die, a pair, or your own mix.',
  accent: '#38bdf8',
  authors: ['Family'],
  category: 'sandboxes',
  order: 22,
};

const SVG_NS = ['http:', '', 'www.w3.org', '2000', 'svg'].join('/');

const PIP_LAYOUTS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Render crisp SVG artwork for any die face (d4..d20, pip faces for d6,
 * underline for 6 and 9, geometric silhouettes for standard polyhedrals).
 */
function createDieSvg(sides, value, size = 76, { isPlaceholder = false, kept = false } = {}) {
  const svg = svgEl('svg', {
    viewBox: '0 0 100 100',
    width: size,
    height: size,
    class: 'dr-die-svg',
    role: 'img',
    'aria-label': isPlaceholder ? `d${sides} ready to roll` : `d${sides} showing ${value}`,
  });

  const fill = isPlaceholder ? '#122240' : kept ? '#fef9c3' : sides === 6 ? '#f8fafc' : '#e0f2fe';
  const stroke = isPlaceholder ? '#38bdf8' : kept ? '#facc15' : '#0f172a';
  const strokeW = kept ? 6 : 4;
  const ink = isPlaceholder ? '#7dd3fc' : '#0f172a';

  if (sides === 4) {
    svg.appendChild(svgEl('polygon', {
      points: '50,8 92,86 8,86',
      fill, stroke, 'stroke-width': strokeW, 'stroke-linejoin': 'round',
    }));
  } else if (sides === 8) {
    svg.appendChild(svgEl('polygon', {
      points: '50,6 92,50 50,94 8,50',
      fill, stroke, 'stroke-width': strokeW, 'stroke-linejoin': 'round',
    }));
  } else if (sides === 10) {
    svg.appendChild(svgEl('polygon', {
      points: '50,6 90,38 78,86 50,94 22,86 10,38',
      fill, stroke, 'stroke-width': strokeW, 'stroke-linejoin': 'round',
    }));
  } else if (sides === 12) {
    svg.appendChild(svgEl('polygon', {
      points: '50,6 88,30 82,76 50,94 18,76 12,30',
      fill, stroke, 'stroke-width': strokeW, 'stroke-linejoin': 'round',
    }));
  } else if (sides === 20) {
    svg.appendChild(svgEl('polygon', {
      points: '50,6 90,28 90,72 50,94 10,72 10,28',
      fill, stroke, 'stroke-width': strokeW, 'stroke-linejoin': 'round',
    }));
    svg.appendChild(svgEl('polygon', {
      points: '50,24 72,62 28,62',
      fill: 'none', stroke: isPlaceholder ? 'rgba(125,211,252,0.28)' : 'rgba(15,23,42,0.16)', 'stroke-width': 2.5,
    }));
  } else {
    svg.appendChild(svgEl('rect', {
      x: 10, y: 10, width: 80, height: 80, rx: 16,
      fill, stroke, 'stroke-width': strokeW,
    }));
  }

  if (isPlaceholder) {
    const q = svgEl('text', {
      x: 50, y: sides === 4 ? 66 : 56,
      'text-anchor': 'middle', 'dominant-baseline': 'central',
      fill: ink, 'font-size': 40, 'font-weight': 900,
    });
    q.textContent = '?';
    svg.appendChild(q);
    return svg;
  }

  // Conventional pips for d6
  if (sides === 6 && PIP_LAYOUTS[value]) {
    for (const [cx, cy] of PIP_LAYOUTS[value]) {
      svg.appendChild(svgEl('circle', { cx, cy, r: 8.5, fill: ink }));
    }
    return svg;
  }

  // Numerals for non-d6 (underline 6 & 9 so they are unambiguous upside-down)
  const textY = sides === 4 ? 60 : 50;
  const num = svgEl('text', {
    x: 50, y: textY,
    'text-anchor': 'middle', 'dominant-baseline': 'central',
    fill: ink,
    'font-size': value >= 10 ? 34 : 38,
    'font-weight': 900,
  });
  num.textContent = String(value);
  svg.appendChild(num);

  if (value === 6 || value === 9) {
    const uy = textY + 17;
    svg.appendChild(svgEl('line', {
      x1: 38, y1: uy, x2: 62, y2: uy,
      stroke: ink, 'stroke-width': 3.5, 'stroke-linecap': 'round',
    }));
  }

  // Small side label underneath
  const lbl = svgEl('text', {
    x: 50, y: sides === 4 ? 80 : 81,
    'text-anchor': 'middle', 'dominant-baseline': 'central',
    fill: 'rgba(15,23,42,0.58)',
    'font-size': 13,
    'font-weight': 800,
  });
  lbl.textContent = `d${sides}`;
  svg.appendChild(lbl);

  return svg;
}

export function mount(ctx) {
  const { container, signal } = ctx;
  const prevCanvasDisplay = ctx.canvas.style.display;
  ctx.canvas.style.display = 'none';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let config = createDefaultConfig();
  let lastResult = null;
  let isRolling = false;
  let rollTimer = null;
  let moreOpen = false;
  let favOpen = false;
  let historyOpen = false;
  let showAllPool = false;
  let expandedHistoryIds = new Set();
  let otherOpenGroups = new Set();
  let favorites = loadFavorites();
  let lastDeletedFav = null;
  let history = [];

  // Root layout
  const root = document.createElement('div');
  root.className = 'dr-root';

  const scroll = document.createElement('div');
  scroll.className = 'dr-scroll';

  // Result display card
  const resultCard = document.createElement('section');
  resultCard.className = 'dr-result-card';
  resultCard.setAttribute('aria-label', 'Roll result');

  // Quick roll row
  const quickSection = document.createElement('div');
  const quickLabel = document.createElement('div');
  quickLabel.className = 'dr-section-label';
  quickLabel.textContent = 'Quick roll';
  const quickRow = document.createElement('div');
  quickRow.className = 'dr-quick-row';
  const quickButtons = [];
  for (const q of QUICK_ROLLS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dr-btn';
    b.textContent = q.label;
    b.setAttribute('aria-label', q.ariaLabel);
    b.addEventListener('click', () => {
      if (isRolling) return;
      config = cloneConfig(q.config);
      otherOpenGroups.clear();
      triggerRoll();
    }, { signal });
    quickRow.appendChild(b);
    quickButtons.push(b);
  }
  quickSection.append(quickLabel, quickRow);

  // Custom dice groups panel
  const groupsPanel = document.createElement('div');
  groupsPanel.className = 'dr-panel';

  const errorBox = document.createElement('div');
  errorBox.className = 'dr-error-box';
  errorBox.setAttribute('role', 'alert');
  errorBox.hidden = true;

  // More options disclosure (Modifier & Scoring)
  const moreDisc = document.createElement('div');
  moreDisc.className = 'dr-disclosure';
  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'dr-disclosure-btn';
  moreBtn.setAttribute('aria-expanded', 'false');
  const moreBody = document.createElement('div');
  moreBody.className = 'dr-disclosure-body is-hidden';
  moreBtn.addEventListener('click', () => {
    moreOpen = !moreOpen;
    moreBtn.setAttribute('aria-expanded', String(moreOpen));
    moreBody.classList.toggle('is-hidden', !moreOpen);
    updateDisclosureLabels();
  }, { signal });
  moreDisc.append(moreBtn, moreBody);

  // Favorites disclosure
  const favDisc = document.createElement('div');
  favDisc.className = 'dr-disclosure';
  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'dr-disclosure-btn';
  favBtn.setAttribute('aria-expanded', 'false');
  const favBody = document.createElement('div');
  favBody.className = 'dr-disclosure-body is-hidden';
  favBtn.addEventListener('click', () => {
    favOpen = !favOpen;
    favBtn.setAttribute('aria-expanded', String(favOpen));
    favBody.classList.toggle('is-hidden', !favOpen);
    updateDisclosureLabels();
  }, { signal });
  favDisc.append(favBtn, favBody);

  // History disclosure
  const histDisc = document.createElement('div');
  histDisc.className = 'dr-disclosure';
  const histBtn = document.createElement('button');
  histBtn.type = 'button';
  histBtn.className = 'dr-disclosure-btn';
  histBtn.setAttribute('aria-expanded', 'false');
  const histBody = document.createElement('div');
  histBody.className = 'dr-disclosure-body is-hidden';
  histBtn.addEventListener('click', () => {
    historyOpen = !historyOpen;
    histBtn.setAttribute('aria-expanded', String(historyOpen));
    histBody.classList.toggle('is-hidden', !historyOpen);
    updateDisclosureLabels();
  }, { signal });
  histDisc.append(histBtn, histBody);

  // Stationary bottom dock
  const dock = document.createElement('div');
  dock.className = 'dr-dock';
  const formulaBar = document.createElement('div');
  formulaBar.className = 'dr-formula-bar';
  const rollBtn = document.createElement('button');
  rollBtn.type = 'button';
  rollBtn.className = 'dr-btn dr-btn-accent dr-roll-btn';
  rollBtn.addEventListener('click', () => {
    if (isRolling) return;
    triggerRoll();
  }, { signal });
  dock.append(formulaBar, rollBtn);

  // Polite live region for final results only
  const liveRegion = document.createElement('div');
  liveRegion.className = 'dr-sr-only';
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('aria-atomic', 'true');

  function announce(msg) {
    if (!msg) return;
    liveRegion.textContent = '';
    setTimeout(() => {
      liveRegion.textContent = msg;
    }, 10);
  }

  function clearResultToReady() {
    lastResult = null;
    showAllPool = false;
  }

  function setLocked(locked) {
    isRolling = locked;
    rollBtn.disabled = locked || !validateConfig(config).ok;
    for (const qb of quickButtons) qb.disabled = locked;
    root.querySelectorAll('.dr-lockable').forEach((el) => {
      el.disabled = locked;
    });
  }

  function updateDisclosureLabels() {
    moreBtn.innerHTML = `<span>More options</span><span>${moreOpen ? '▾' : '▸'}</span>`;
    favBtn.innerHTML = `<span>Favorites (${favorites.length})</span><span>${favOpen ? '▾' : '▸'}</span>`;
    histBtn.innerHTML = `<span>History (${history.length})</span><span>${historyOpen ? '▾' : '▸'}</span>`;
  }

  function renderFormulaAndDock() {
    const check = validateConfig(config);
    if (!check.ok) {
      formulaBar.textContent = 'Fix setup to roll';
      rollBtn.textContent = 'Roll';
      rollBtn.disabled = true;
      errorBox.hidden = false;
      errorBox.textContent = check.errors[0];
      return;
    }

    errorBox.hidden = true;
    const pool = formatPoolFormula(check.normalized.groups);
    const mod = formatModifier(check.normalized.modifier, true);
    const prefix =
      check.normalized.scoring === 'highest'
        ? `Highest of ${pool}`
        : check.normalized.scoring === 'lowest'
        ? `Lowest of ${pool}`
        : pool;

    formulaBar.innerHTML = '';
    formulaBar.append(document.createTextNode(prefix));
    if (mod) {
      const span = document.createElement('span');
      span.className = 'dr-formula-mod';
      span.textContent = ` ${mod}`;
      formulaBar.append(span);
    }

    rollBtn.textContent = `Roll ${formatFormula(check.normalized)}`;
    rollBtn.disabled = isRolling;
  }

  function renderResult() {
    resultCard.innerHTML = '';
    resultCard.classList.toggle('is-rolling', isRolling);

    if (!lastResult) {
      const readyDie = createDieSvg(
        validateConfig(config).ok ? config.groups[0].sides : 6,
        0,
        96,
        { isPlaceholder: true }
      );
      const wrap = document.createElement('div');
      wrap.className = 'dr-die-wrap';
      wrap.appendChild(readyDie);
      const lbl = document.createElement('div');
      lbl.className = 'dr-ready-label';
      lbl.textContent = 'Ready to roll';
      resultCard.append(wrap, lbl);
      return;
    }

    const r = lastResult;
    const keptSet = new Set(r.keptIndices);
    const isSingleUnmodified = r.faces.length === 1 && r.modifier === 0;

    if (r.config.scoring === 'highest' || r.config.scoring === 'lowest') {
      const badge = document.createElement('div');
      badge.className = 'dr-result-badge';
      badge.textContent = r.config.scoring === 'highest' ? 'Highest' : 'Lowest';
      resultCard.appendChild(badge);
    }

    if (!isSingleUnmodified) {
      const head = document.createElement('div');
      head.className = 'dr-result-headline';
      head.textContent = String(r.total);
      resultCard.appendChild(head);
    }

    // Ordinary rolls show every die; large pools (>16) show compact summary + expandable list
    if (r.faces.length <= 16 || showAllPool) {
      const row = document.createElement('div');
      row.className = 'dr-dice-row';
      const dieSize = isSingleUnmodified ? 112 : r.faces.length <= 4 ? 76 : r.faces.length <= 10 ? 60 : 48;
      r.faces.forEach((f, idx) => {
        const isKept = keptSet.has(idx);
        const dim = r.config.scoring !== 'sum' && !isKept;
        const wrap = document.createElement('div');
        wrap.className = `dr-die-wrap${dim ? ' is-dimmed' : ''}${r.config.scoring !== 'sum' && isKept ? ' is-kept' : ''}`;
        wrap.appendChild(createDieSvg(f.sides, f.value, dieSize, { kept: r.config.scoring !== 'sum' && isKept }));
        if (r.config.scoring !== 'sum' && isKept) {
          const mark = document.createElement('span');
          mark.className = 'dr-die-kept-mark';
          mark.setAttribute('aria-hidden', 'true');
          mark.textContent = '✓';
          wrap.appendChild(mark);
        }
        row.appendChild(wrap);
      });
      resultCard.appendChild(row);
    } else {
      const summary = summarizeFaces(r.faces);
      const sw = document.createElement('div');
      sw.className = 'dr-summary-wrap';
      for (const grp of summary) {
        const sg = document.createElement('div');
        sg.className = 'dr-summary-group';
        for (const item of grp.entries) {
          const chip = document.createElement('span');
          chip.className = 'dr-summary-chip';
          chip.textContent = `${item.count}× ${item.value} (d${grp.sides})`;
          sg.appendChild(chip);
        }
        sw.appendChild(sg);
      }
      resultCard.appendChild(sw);
    }

    if (r.faces.length > 16) {
      const tog = document.createElement('button');
      tog.type = 'button';
      tog.className = 'dr-expand-btn';
      tog.textContent = showAllPool ? 'Hide individual dice' : `Show all ${r.faces.length} dice`;
      tog.addEventListener('click', () => {
        showAllPool = !showAllPool;
        renderResult();
      }, { signal });
      resultCard.appendChild(tog);
    }

    if (r.calculation) {
      const calc = document.createElement('div');
      calc.className = 'dr-result-calc';
      calc.textContent = r.calculation;
      resultCard.appendChild(calc);
    }
  }

  function renderGroups() {
    groupsPanel.innerHTML = '';
    const check = validateConfig(config);
    const totalDice = check.totalDice;

    config.groups.forEach((g, idx) => {
      const card = document.createElement('div');
      card.className = 'dr-group-card';

      const top = document.createElement('div');
      top.className = 'dr-group-top';

      // Quantity stepper
      const stepper = document.createElement('div');
      stepper.className = 'dr-stepper';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'dr-btn dr-lockable';
      minusBtn.textContent = '−';
      minusBtn.setAttribute('aria-label', `Decrease dice count for group ${idx + 1}`);
      minusBtn.disabled = isRolling || Number(g.count) <= 1;
      minusBtn.addEventListener('click', () => {
        const cur = Number(g.count);
        g.count = Number.isFinite(cur) ? Math.max(1, cur - 1) : 1;
        clearResultToReady();
        renderAll();
      }, { signal });

      const qtyInput = document.createElement('input');
      qtyInput.type = 'text';
      qtyInput.inputMode = 'numeric';
      qtyInput.className = 'dr-input dr-lockable';
      qtyInput.value = String(g.count);
      qtyInput.setAttribute('aria-label', `Number of dice for group ${idx + 1}`);
      qtyInput.addEventListener('input', () => {
        g.count = qtyInput.value;
        clearResultToReady();
        renderResult();
        renderFormulaAndDock();
        renderSaveButtonState();
      }, { signal });

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'dr-btn dr-lockable';
      plusBtn.textContent = '+';
      plusBtn.setAttribute('aria-label', `Increase dice count for group ${idx + 1}`);
      plusBtn.disabled = isRolling || totalDice >= MAX_TOTAL_DICE;
      plusBtn.addEventListener('click', () => {
        const cur = Number(g.count);
        g.count = Number.isFinite(cur) ? cur + 1 : 1;
        clearResultToReady();
        renderAll();
      }, { signal });

      stepper.append(minusBtn, qtyInput, plusBtn);
      top.appendChild(stepper);

      if (config.groups.length > 1) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'dr-btn dr-btn-danger dr-lockable';
        rmBtn.textContent = 'Remove';
        rmBtn.setAttribute('aria-label', `Remove group ${idx + 1}`);
        rmBtn.addEventListener('click', () => {
          config.groups.splice(idx, 1);
          otherOpenGroups.clear();
          clearResultToReady();
          renderAll();
        }, { signal });
        top.appendChild(rmBtn);
      }

      // Sides chips
      const sidesRow = document.createElement('div');
      sidesRow.className = 'dr-sides-row';
      for (const s of STANDARD_SIDES) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `dr-btn dr-side-chip dr-lockable${Number(g.sides) === s && !otherOpenGroups.has(idx) ? ' is-active' : ''}`;
        chip.textContent = `d${s}`;
        chip.setAttribute('aria-pressed', String(Number(g.sides) === s && !otherOpenGroups.has(idx)));
        chip.addEventListener('click', () => {
          g.sides = s;
          otherOpenGroups.delete(idx);
          clearResultToReady();
          renderAll();
        }, { signal });
        sidesRow.appendChild(chip);
      }

      const isCustomSide = !STANDARD_SIDES.includes(Number(g.sides)) || otherOpenGroups.has(idx);
      const otherChip = document.createElement('button');
      otherChip.type = 'button';
      otherChip.className = `dr-btn dr-side-chip dr-lockable${isCustomSide ? ' is-active' : ''}`;
      otherChip.textContent = 'Other';
      otherChip.setAttribute('aria-pressed', String(isCustomSide));
      otherChip.addEventListener('click', () => {
        otherOpenGroups.add(idx);
        renderGroups();
      }, { signal });
      sidesRow.appendChild(otherChip);

      card.append(top, sidesRow);

      if (isCustomSide) {
        const otherRow = document.createElement('div');
        otherRow.className = 'dr-other-row';
        const oLbl = document.createElement('span');
        oLbl.textContent = `Sides (${MIN_SIDES}–${MAX_SIDES}):`;
        const oInput = document.createElement('input');
        oInput.type = 'text';
        oInput.inputMode = 'numeric';
        oInput.className = 'dr-input dr-lockable';
        oInput.value = String(g.sides);
        oInput.setAttribute('aria-label', `Custom sides for group ${idx + 1}`);
        oInput.addEventListener('input', () => {
          g.sides = oInput.value;
          clearResultToReady();
          renderResult();
          renderFormulaAndDock();
          renderSaveButtonState();
        }, { signal });
        otherRow.append(oLbl, oInput);
        card.appendChild(otherRow);
      }

      groupsPanel.appendChild(card);
    });

    const actions = document.createElement('div');
    actions.className = 'dr-group-actions';

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'dr-btn dr-lockable';
    addBtn.textContent = '+ Add dice';
    addBtn.disabled = isRolling || totalDice >= MAX_TOTAL_DICE;
    addBtn.addEventListener('click', () => {
      config.groups.push({ count: 1, sides: 6 });
      clearResultToReady();
      renderAll();
    }, { signal });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'dr-btn dr-lockable';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', () => {
      config = createDefaultConfig();
      otherOpenGroups.clear();
      clearResultToReady();
      renderAll();
    }, { signal });

    actions.append(addBtn, resetBtn);
    groupsPanel.append(actions, errorBox);
  }

  function renderMoreOptions() {
    moreBody.innerHTML = '';

    const modLbl = document.createElement('div');
    modLbl.className = 'dr-section-label';
    modLbl.textContent = `Modifier (${MIN_MODIFIER} to +${MAX_MODIFIER})`;

    const modStepper = document.createElement('div');
    modStepper.className = 'dr-stepper';

    const mMinus = document.createElement('button');
    mMinus.type = 'button';
    mMinus.className = 'dr-btn dr-lockable';
    mMinus.textContent = '−';
    mMinus.setAttribute('aria-label', 'Decrease modifier');
    mMinus.addEventListener('click', () => {
      const cur = Number(config.modifier);
      config.modifier = Number.isFinite(cur) ? Math.max(MIN_MODIFIER, cur - 1) : 0;
      clearResultToReady();
      renderAll();
    }, { signal });

    const mInput = document.createElement('input');
    mInput.type = 'text';
    mInput.inputMode = 'text';
    mInput.className = 'dr-input dr-lockable';
    mInput.value = String(config.modifier);
    mInput.setAttribute('aria-label', 'Modifier value');
    mInput.addEventListener('input', () => {
      config.modifier = mInput.value;
      clearResultToReady();
      renderResult();
      renderFormulaAndDock();
      renderSaveButtonState();
    }, { signal });

    const mPlus = document.createElement('button');
    mPlus.type = 'button';
    mPlus.className = 'dr-btn dr-lockable';
    mPlus.textContent = '+';
    mPlus.setAttribute('aria-label', 'Increase modifier');
    mPlus.addEventListener('click', () => {
      const cur = Number(config.modifier);
      config.modifier = Number.isFinite(cur) ? Math.min(MAX_MODIFIER, cur + 1) : 0;
      clearResultToReady();
      renderAll();
    }, { signal });

    modStepper.append(mMinus, mInput, mPlus);

    const scLbl = document.createElement('div');
    scLbl.className = 'dr-section-label';
    scLbl.textContent = 'Scoring';
    const scRow = document.createElement('div');
    scRow.className = 'dr-scoring-row';
    for (const [id, label] of [
      ['sum', 'Sum'],
      ['highest', 'Highest'],
      ['lowest', 'Lowest'],
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `dr-btn dr-lockable${config.scoring === id ? ' is-active' : ''}`;
      b.textContent = label;
      b.setAttribute('aria-pressed', String(config.scoring === id));
      b.addEventListener('click', () => {
        config.scoring = id;
        clearResultToReady();
        renderAll();
      }, { signal });
      scRow.appendChild(b);
    }

    const rule = document.createElement('div');
    rule.className = 'dr-rule-note';
    rule.textContent = 'Highest and Lowest keep one die across the whole pool. Ties highlight the first match.';

    moreBody.append(modLbl, modStepper, scLbl, scRow, rule);
  }

  let saveBtnRef = null;
  function renderSaveButtonState() {
    if (saveBtnRef) {
      saveBtnRef.disabled = isRolling || !validateConfig(config).ok;
    }
  }

  function renderFavorites() {
    favBody.innerHTML = '';

    const saveRow = document.createElement('div');
    saveRow.className = 'dr-save-row';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 32;
    nameInput.placeholder = 'Name (e.g. Attack)';
    nameInput.className = 'dr-input dr-input-text dr-lockable';
    nameInput.setAttribute('aria-label', 'Favorite roll name');

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'dr-btn dr-btn-accent dr-lockable';
    saveBtn.textContent = 'Save';
    saveBtnRef = saveBtn;
    saveBtn.addEventListener('click', () => {
      const check = validateConfig(config);
      if (!check.ok) return;
      const name = nameInput.value.trim().slice(0, 32) || formatFormula(check.normalized);
      favorites = [
        ...favorites,
        { id: `fav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, config: check.normalized },
      ];
      saveFavorites(favorites);
      lastDeletedFav = null;
      nameInput.value = '';
      renderFavorites();
      updateDisclosureLabels();
    }, { signal });

    saveRow.append(nameInput, saveBtn);
    favBody.appendChild(saveRow);
    renderSaveButtonState();

    if (lastDeletedFav) {
      const undo = document.createElement('div');
      undo.className = 'dr-undo-bar';
      const txt = document.createElement('span');
      txt.textContent = `Deleted "${lastDeletedFav.item.name}".`;
      const uBtn = document.createElement('button');
      uBtn.type = 'button';
      uBtn.className = 'dr-btn';
      uBtn.textContent = 'Undo';
      uBtn.addEventListener('click', () => {
        favorites.splice(lastDeletedFav.index, 0, lastDeletedFav.item);
        saveFavorites(favorites);
        lastDeletedFav = null;
        renderFavorites();
        updateDisclosureLabels();
      }, { signal });
      undo.append(txt, uBtn);
      favBody.appendChild(undo);
    }

    const list = document.createElement('div');
    list.className = 'dr-list';
    if (favorites.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'dr-rule-note';
      empty.textContent = 'No saved favorites yet.';
      list.appendChild(empty);
    } else {
      favorites.forEach((fav, idx) => {
        const row = document.createElement('div');
        row.className = 'dr-list-row';
        const main = document.createElement('button');
        main.type = 'button';
        main.className = 'dr-list-main dr-lockable';
        const title = document.createElement('span');
        title.className = 'dr-list-title';
        title.textContent = fav.name;
        const sub = document.createElement('span');
        sub.className = 'dr-list-sub';
        sub.textContent = formatFormula(fav.config);
        main.append(title, sub);
        main.addEventListener('click', () => {
          if (isRolling) return;
          config = cloneConfig(fav.config);
          otherOpenGroups.clear();
          triggerRoll();
        }, { signal });

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'dr-btn dr-btn-danger dr-lockable';
        del.textContent = 'Delete';
        del.setAttribute('aria-label', `Delete favorite ${fav.name}`);
        del.addEventListener('click', () => {
          const [removed] = favorites.splice(idx, 1);
          lastDeletedFav = { item: removed, index: idx };
          saveFavorites(favorites);
          renderFavorites();
          updateDisclosureLabels();
        }, { signal });

        row.append(main, del);
        list.appendChild(row);
      });
    }
    favBody.appendChild(list);
  }

  function renderHistory() {
    histBody.innerHTML = '';
    if (history.length > 0) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'dr-btn dr-btn-danger dr-lockable';
      clearBtn.textContent = 'Clear history';
      clearBtn.addEventListener('click', () => {
        history = [];
        expandedHistoryIds.clear();
        renderHistory();
        updateDisclosureLabels();
      }, { signal });
      histBody.appendChild(clearBtn);
    }

    const list = document.createElement('div');
    list.className = 'dr-list';
    if (history.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'dr-rule-note';
      empty.textContent = 'No rolls yet this session.';
      list.appendChild(empty);
    } else {
      for (const item of history) {
        const row = document.createElement('div');
        row.className = 'dr-list-row';
        const expanded = expandedHistoryIds.has(item.id);

        const main = document.createElement('button');
        main.type = 'button';
        main.className = 'dr-list-main';
        main.setAttribute('aria-expanded', String(expanded));
        const t = document.createElement('span');
        t.className = 'dr-list-title';
        t.textContent = `${item.formula} → ${item.total}`;
        const s = document.createElement('span');
        s.className = 'dr-list-sub';
        s.textContent = expanded ? 'Tap to hide faces' : 'Tap to see faces';
        main.append(t, s);
        main.addEventListener('click', () => {
          if (expandedHistoryIds.has(item.id)) expandedHistoryIds.delete(item.id);
          else expandedHistoryIds.add(item.id);
          renderHistory();
        }, { signal });

        const again = document.createElement('button');
        again.type = 'button';
        again.className = 'dr-btn dr-lockable';
        again.textContent = 'Roll again';
        again.addEventListener('click', () => {
          if (isRolling) return;
          config = cloneConfig(item.config);
          otherOpenGroups.clear();
          triggerRoll();
        }, { signal });

        row.append(main, again);

        if (expanded) {
          const detail = document.createElement('div');
          detail.className = 'dr-history-detail';
          const kept = new Set(item.keptIndices);
          detail.textContent = item.faces
            .map((f, i) => `${f.value}(d${f.sides})${kept.has(i) && item.config.scoring !== 'sum' ? '✓' : ''}`)
            .join(', ');
          row.appendChild(detail);
        }

        list.appendChild(row);
      }
    }
    histBody.appendChild(list);
  }

  function renderAll() {
    renderResult();
    renderGroups();
    renderMoreOptions();
    renderFavorites();
    renderHistory();
    renderFormulaAndDock();
    updateDisclosureLabels();
  }

  function finalizeRoll(snapshot) {
    lastResult = snapshot;
    history = pushHistory(history, snapshot);
    setLocked(false);
    renderAll();
    const spoken =
      snapshot.config.scoring === 'highest'
        ? `Rolled ${snapshot.formula}. Highest result is ${snapshot.total}.`
        : snapshot.config.scoring === 'lowest'
        ? `Rolled ${snapshot.formula}. Lowest result is ${snapshot.total}.`
        : `Rolled ${snapshot.formula}. Total is ${snapshot.total}.`;
    announce(spoken);
  }

  function triggerRoll() {
    if (isRolling) return;
    const check = validateConfig(config);
    if (!check.ok) {
      renderFormulaAndDock();
      return;
    }

    // Draw all outcomes ONCE before animating
    const snapshot = executeRoll(check.normalized);
    if (rollTimer !== null) {
      clearTimeout(rollTimer);
      rollTimer = null;
    }

    if (prefersReducedMotion) {
      finalizeRoll(snapshot);
      return;
    }

    lastResult = snapshot;
    showAllPool = false;
    setLocked(true);
    renderResult();
    renderFormulaAndDock();

    rollTimer = setTimeout(() => {
      rollTimer = null;
      finalizeRoll(snapshot);
    }, ROLL_ANIM_MS);
  }

  // Space to roll when focus is on the page (never double-trigger focused buttons or inputs)
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    e.preventDefault();
    triggerRoll();
  }, { signal });

  scroll.append(resultCard, quickSection, groupsPanel, moreDisc, favDisc, histDisc);
  root.append(scroll, dock, liveRegion);
  container.appendChild(root);

  renderAll();

  return {
    reset() {
      if (rollTimer !== null) {
        clearTimeout(rollTimer);
        rollTimer = null;
      }
      isRolling = false;
      config = createDefaultConfig();
      otherOpenGroups.clear();
      clearResultToReady();
      renderAll();
    },
    destroy() {
      if (rollTimer !== null) {
        clearTimeout(rollTimer);
        rollTimer = null;
      }
      root.remove();
      ctx.canvas.style.display = prevCanvasDisplay;
    },
  };
}
