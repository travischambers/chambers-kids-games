import './style.css';
import {
  MODE_LIMITS,
  createFingerPickerMachine,
} from './logic.js';

export const meta = {
  id: 'finger-picker',
  name: 'Finger Picker',
  icon: '☝️',
  blurb: 'Pick a player, make teams, or decide who goes first.',
  accent: '#38bdf8',
  authors: ['Family'],
  category: 'sandboxes',
  order: 21,
};

// High-contrast, color-blind-friendly team palette matching A-E labels
const TEAM_COLORS = [
  '#38bdf8', // A - Sky
  '#f472b6', // B - Pink
  '#facc15', // C - Yellow
  '#4ade80', // D - Green
  '#c084fc', // E - Purple
];

const PICK_WINNER_COLOR = '#22d3ee';
const RING_BASE_COLOR = '#e2e8f0';
const PULSE_DURATION_MS = 460;

function getRingRadius(contactCount, width, height) {
  const minDim = Math.min(width || 360, height || 640);
  const ideal = Math.max(30, Math.min(44, minDim * 0.11));
  if (contactCount <= 4) return ideal;
  return Math.max(26, ideal - (contactCount - 4) * 2.2);
}

/**
 * Place result badges outside the fingertip area, testing alternate sides
 * to avoid collisions with existing badges and clamping inside the viewport.
 */
function layoutBadges(items, radius, width, height) {
  const padTop = 98;
  const padBottom = 78;
  const padSide = 16;
  const placed = [];

  function overlaps(x, y, bw, bh) {
    for (const p of placed) {
      const dx = Math.abs(x - p.x);
      const dy = Math.abs(y - p.y);
      if (dx < (bw + p.w) * 0.5 + 8 && dy < (bh + p.h) * 0.5 + 8) {
        return true;
      }
    }
    return false;
  }

  // Candidate offset angles around the fingertip (top first so fingers don't cover them)
  const angles = [
    -Math.PI / 2,
    -Math.PI / 4,
    (-3 * Math.PI) / 4,
    0,
    Math.PI,
    Math.PI / 4,
    (3 * Math.PI) / 4,
    Math.PI / 2,
  ];

  return items.map((item) => {
    const bw = item.badgeW;
    const bh = item.badgeH;
    const dist = radius + Math.max(bw, bh) * 0.5 + 14;
    let bestX = item.x;
    let bestY = item.y - dist;
    let found = false;

    for (const ang of angles) {
      const cx = Math.max(padSide + bw * 0.5, Math.min(width - padSide - bw * 0.5, item.x + Math.cos(ang) * dist));
      const cy = Math.max(padTop + bh * 0.5, Math.min(height - padBottom - bh * 0.5, item.y + Math.sin(ang) * dist));
      if (!overlaps(cx, cy, bw, bh)) {
        bestX = cx;
        bestY = cy;
        found = true;
        break;
      }
    }

    if (!found) {
      bestX = Math.max(padSide + bw * 0.5, Math.min(width - padSide - bw * 0.5, item.x));
      bestY = Math.max(padTop + bh * 0.5, Math.min(height - padBottom - bh * 0.5, item.y - dist));
    }

    placed.push({ x: bestX, y: bestY, w: bw, h: bh });
    return { ...item, bx: bestX, by: bestY };
  });
}

function drawRoundedRect(c, x, y, w, h, r) {
  c.beginPath();
  if (typeof c.roundRect === 'function') {
    c.roundRect(x, y, w, h, r);
  } else {
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
}

export function mount(ctx) {
  const { container, signal } = ctx;
  const prevCanvasDisplay = ctx.canvas.style.display;
  ctx.canvas.style.display = 'none';

  const supportsVibration = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isTouchCapable =
    typeof navigator !== 'undefined' &&
    ((navigator.maxTouchPoints || 0) > 0 || (typeof window !== 'undefined' && 'ontouchstart' in window));

  let width = ctx.width || window.innerWidth;
  let height = ctx.height || window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId = null;
  let helpOpen = false;
  let lastTriggerEl = null;

  // Root DOM tree
  const root = document.createElement('div');
  root.className = 'fp-root';

  // Canvas play surface (Pointer Events + pointer capture)
  const surface = document.createElement('canvas');
  surface.className = 'fp-surface';
  surface.setAttribute('aria-label', 'Finger Picker touch surface');
  const drawCtx = surface.getContext('2d');

  // Top compact mode + count toolbar
  const topBar = document.createElement('div');
  topBar.className = 'fp-top-bar';
  topBar.setAttribute('role', 'toolbar');
  topBar.setAttribute('aria-label', 'Picker mode and count');

  const modeGroup = document.createElement('div');
  modeGroup.className = 'fp-mode-group';

  const modeButtons = new Map();
  for (const [id, label] of [
    ['pick', 'Pick'],
    ['teams', 'Teams'],
    ['order', 'Order'],
  ]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fp-btn';
    btn.textContent = label;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => {
      machine.setMode(id);
    }, { signal });
    modeGroup.appendChild(btn);
    modeButtons.set(id, btn);
  }

  const countGroup = document.createElement('div');
  countGroup.className = 'fp-count-group';
  countGroup.setAttribute('aria-label', 'Number selector');

  const countButtons = [];
  for (let n = 1; n <= 5; n += 1) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fp-btn fp-count-btn';
    btn.textContent = String(n);
    btn.setAttribute('aria-label', `Select ${n}`);
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => {
      machine.setCount(n);
    }, { signal });
    countGroup.appendChild(btn);
    countButtons.push({ n, btn });
  }

  topBar.append(modeGroup, countGroup);

  // Center idle prompt
  const centerPrompt = document.createElement('div');
  centerPrompt.className = 'fp-center-prompt';
  const promptTitle = document.createElement('div');
  promptTitle.className = 'fp-prompt-title';
  promptTitle.textContent = 'Everyone hold one finger here.';
  const promptSub = document.createElement('div');
  promptSub.className = 'fp-prompt-sub';
  promptSub.textContent = 'Hold still for 2 seconds once enough fingers are down.';
  centerPrompt.append(promptTitle, promptSub);

  if (!isTouchCapable) {
    const mouseNote = document.createElement('div');
    mouseNote.className = 'fp-mouse-note';
    mouseNote.textContent = 'Group play needs a multi-touch screen.';
    centerPrompt.appendChild(mouseNote);
  }

  // Non-intrusive top status pill (hidden during idle)
  const statusPill = document.createElement('div');
  statusPill.className = 'fp-status-pill is-hidden';

  // Polite live region for meaningful transitions only
  const liveRegion = document.createElement('div');
  liveRegion.className = 'fp-sr-only';
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('aria-atomic', 'true');

  // Bottom toolbar: Vibration, Help (Home & Fullscreen live in the shared Arcade HUD)
  const bottomBar = document.createElement('div');
  bottomBar.className = 'fp-bottom-bar';
  const bottomInner = document.createElement('div');
  bottomInner.className = 'fp-bottom-inner';
  bottomInner.setAttribute('role', 'toolbar');
  bottomInner.setAttribute('aria-label', 'Picker options');

  const btnVibrate = document.createElement('button');
  btnVibrate.type = 'button';
  btnVibrate.className = 'fp-btn';
  btnVibrate.textContent = 'Vibrate';
  btnVibrate.setAttribute('aria-pressed', 'false');
  if (!supportsVibration) {
    btnVibrate.disabled = true;
    btnVibrate.title = 'Vibration is not supported on this device';
    btnVibrate.setAttribute('aria-label', 'Vibration unavailable on this device');
  } else {
    btnVibrate.setAttribute('aria-label', 'Toggle vibration on reveal');
    btnVibrate.addEventListener('click', () => {
      const snap = machine.getSnapshot();
      machine.setVibration(!snap.vibrationEnabled);
    }, { signal });
  }

  const btnHelp = document.createElement('button');
  btnHelp.type = 'button';
  btnHelp.className = 'fp-btn';
  btnHelp.textContent = 'Help';
  btnHelp.setAttribute('aria-label', 'Open help dialog');
  btnHelp.addEventListener('click', () => openHelp(btnHelp), { signal });

  bottomInner.append(btnVibrate, btnHelp);
  bottomBar.appendChild(bottomInner);

  // Accessible Help Dialog
  const helpBackdrop = document.createElement('div');
  helpBackdrop.className = 'fp-help-backdrop is-hidden';
  const helpDialog = document.createElement('div');
  helpDialog.className = 'fp-help-dialog';
  helpDialog.setAttribute('role', 'dialog');
  helpDialog.setAttribute('aria-modal', 'true');
  helpDialog.setAttribute('aria-labelledby', 'fp-help-heading');

  const helpHeader = document.createElement('div');
  helpHeader.className = 'fp-help-header';
  const helpHeading = document.createElement('h2');
  helpHeading.id = 'fp-help-heading';
  helpHeading.className = 'fp-help-title';
  helpHeading.textContent = 'How to Play Finger Picker';
  const btnHelpClose = document.createElement('button');
  btnHelpClose.type = 'button';
  btnHelpClose.className = 'fp-btn is-active';
  btnHelpClose.textContent = 'Done';
  btnHelpClose.setAttribute('aria-label', 'Close help dialog');
  btnHelpClose.addEventListener('click', () => closeHelp(), { signal });
  helpHeader.append(helpHeading, btnHelpClose);

  const helpBody = document.createElement('div');
  helpBody.innerHTML = `
    <p>Place a phone or tablet flat on the table. Everyone holds <strong>one finger</strong> on the dark screen at the same time — no Start button needed!</p>
    <h3>Modes</h3>
    <ul>
      <li><strong>Pick (1–5):</strong> Highlights K random winners. Needs at least K + 1 fingers to start.</li>
      <li><strong>Teams (2–5):</strong> Splits everyone into K balanced teams labeled <strong>A–E</strong> with matching colors. Needs at least K fingers.</li>
      <li><strong>Order:</strong> Assigns everyone a unique turn number from <strong>1</strong> through <strong>N</strong>. Needs at least 2 fingers.</li>
    </ul>
    <h3>Restarting</h3>
    <p>After a reveal, lift all fingers to clear the result after a brief moment — or touch down right away to start a new round. Leaving the page or rotating the screen cancels the current round.</p>
    <h3>Toolbar &amp; Hardware</h3>
    <ul>
      <li>Controls lock while fingers are on the screen so nobody accidentally changes the mode.</li>
      <li><strong>Vibrate</strong> pulses gently on reveal when supported by your device.</li>
      <li>Most phones support 5–10 simultaneous touches; desktop mice can only test one pointer at a time.</li>
    </ul>
  `;

  helpDialog.append(helpHeader, helpBody);
  helpBackdrop.appendChild(helpDialog);
  helpBackdrop.addEventListener('click', (e) => {
    if (e.target === helpBackdrop) closeHelp();
  }, { signal });

  function openHelp(trigger) {
    lastTriggerEl = trigger || document.activeElement;
    helpOpen = true;
    machine.abortRound('help-open');
    helpBackdrop.classList.remove('is-hidden');
    btnHelpClose.focus();
  }

  function closeHelp() {
    helpOpen = false;
    helpBackdrop.classList.add('is-hidden');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    syncUI(machine.getSnapshot());
  }

  function announce(text) {
    if (!text) return;
    if (liveRegion.textContent === text) return;
    liveRegion.textContent = text;
  }

  function triggerVibrate() {
    if (!supportsVibration) return;
    try {
      navigator.vibrate(45);
    } catch {
      // Silently ignore rejection or unsupported hardware
    }
  }

  function syncUI(snap) {
    const locked = snap.controlsLocked;

    for (const [id, btn] of modeButtons) {
      const active = snap.mode === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.disabled = locked;
    }

    const limits = MODE_LIMITS[snap.mode];
    countGroup.classList.toggle('fp-is-hidden', !limits);
    if (limits) {
      for (const { n, btn } of countButtons) {
        const valid = n >= limits.min && n <= limits.max;
        btn.classList.toggle('fp-is-hidden', !valid);
        const active = valid && snap.count === n;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
        btn.disabled = locked;
      }
    }

    if (supportsVibration) {
      btnVibrate.setAttribute('aria-pressed', String(snap.vibrationEnabled));
      btnVibrate.classList.toggle('is-active', snap.vibrationEnabled);
      btnVibrate.disabled = locked;
    }

    btnHelp.disabled = locked;

    // Prompt & status pill visibility
    centerPrompt.classList.toggle('fp-is-hidden', snap.phase !== 'idle');
    statusPill.classList.toggle('is-results', snap.phase === 'results');

    if (snap.phase === 'idle') {
      statusPill.classList.add('is-hidden');
      statusPill.textContent = '';
    } else if (snap.phase === 'collecting') {
      statusPill.classList.remove('is-hidden');
      statusPill.textContent = `${snap.contactCount} here · Need ${snap.needed} more.`;
    } else if (snap.phase === 'countdown') {
      statusPill.classList.remove('is-hidden');
      statusPill.textContent = `${snap.contactCount} here · Hold still`;
    } else if (snap.phase === 'results') {
      statusPill.classList.remove('is-hidden');
      statusPill.textContent = 'Lift all fingers to play again.';
    }
  }

  function formatAnnouncement(reason, snap) {
    if (reason === 'countdown-start') {
      return `${snap.contactCount} fingers ready. Hold still.`;
    }
    if (reason === 'contact-join' && snap.phase === 'collecting') {
      return `${snap.contactCount} here. Need ${snap.needed} more.`;
    }
    if (reason === 'contact-leave' && snap.phase === 'collecting') {
      return `Countdown paused. Need ${snap.needed} more.`;
    }
    if (reason === 'reveal') {
      if (snap.resultMode === 'pick') {
        const count = snap.results.filter((r) => r.assignment?.winner).length;
        return count === 1 ? '1 winner picked. Lift all fingers to play again.' : `${count} winners picked. Lift all fingers to play again.`;
      }
      if (snap.resultMode === 'teams') {
        return `Teams assigned. Lift all fingers to play again.`;
      }
      return `Turn order ready. Lift all fingers to play again.`;
    }
    if (reason === 'results-cleared') {
      return 'Ready for the next round.';
    }
    return '';
  }

  const machine = createFingerPickerMachine({
    onChange({ reason, snapshot, vibrate }) {
      syncUI(snapshot);
      if (reason === 'reveal' && vibrate) triggerVibrate();
      const msg = formatAnnouncement(reason, snapshot);
      if (msg) announce(msg);
      scheduleRender();
    },
  });

  function sizeSurface() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    surface.width = Math.round(width * dpr);
    surface.height = Math.round(height * dpr);
    surface.style.width = `${width}px`;
    surface.style.height = `${height}px`;
    drawCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function needsAnimation(snap) {
    if (snap.phase === 'countdown') return true;
    if (snap.phase === 'results' && !prefersReducedMotion && snap.revealPulseAt !== null) {
      return performance.now() - snap.revealPulseAt < PULSE_DURATION_MS + 40;
    }
    return false;
  }

  function scheduleRender() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      const snap = machine.getSnapshot();
      render(snap);
      if (needsAnimation(snap)) {
        scheduleRender();
      }
    });
  }

  function render(snap) {
    drawCtx.clearRect(0, 0, width, height);

    if (snap.phase === 'idle') return;

    if (snap.phase === 'collecting' || snap.phase === 'countdown') {
      const r = getRingRadius(snap.contactCount, width, height);
      const progress = snap.phase === 'countdown' ? machine.getCountdownProgress() : 0;

      for (const c of snap.contacts) {
        // Subtle outer halo
        drawCtx.save();
        drawCtx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        drawCtx.lineWidth = 10;
        drawCtx.beginPath();
        drawCtx.arc(c.x, c.y, r + 6, 0, Math.PI * 2);
        drawCtx.stroke();

        // Main bright fingertip ring (center stays open for the finger!)
        drawCtx.strokeStyle = snap.phase === 'countdown' ? '#7dd3fc' : RING_BASE_COLOR;
        drawCtx.lineWidth = 4;
        drawCtx.beginPath();
        drawCtx.arc(c.x, c.y, r, 0, Math.PI * 2);
        drawCtx.stroke();

        // Synchronized countdown progress arc around each contact
        if (snap.phase === 'countdown' && progress > 0) {
          drawCtx.strokeStyle = '#facc15';
          drawCtx.lineWidth = 6.5;
          drawCtx.lineCap = 'round';
          drawCtx.beginPath();
          drawCtx.arc(c.x, c.y, r + 8, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
          drawCtx.stroke();
        }
        drawCtx.restore();
      }
      return;
    }

    // Results phase
    const results = snap.results;
    const r = getRingRadius(results.length, width, height);
    const pulseElapsed =
      snap.revealPulseAt !== null && !prefersReducedMotion
        ? performance.now() - snap.revealPulseAt
        : PULSE_DURATION_MS + 1;
    const pulseT = pulseElapsed < PULSE_DURATION_MS ? pulseElapsed / PULSE_DURATION_MS : 1;

    // Build badge metadata for collision-avoiding placement
    const badgeInputs = results
      .map((entry) => {
        const a = entry.assignment;
        if (!a) return null;
        if (a.kind === 'pick' && !a.winner) return null;
        const isOrderFirst = a.kind === 'order' && a.rank === 1;
        const badgeW = a.kind === 'order' ? (isOrderFirst ? 56 : 46) : a.kind === 'team' ? 46 : 44;
        const badgeH = badgeW;
        return { entry, a, badgeW, badgeH };
      })
      .filter(Boolean);

    const laidOut = layoutBadges(
      badgeInputs.map((b) => ({ ...b, x: b.entry.x, y: b.entry.y })),
      r,
      width,
      height
    );

    // Draw fingertip rings first
    for (const entry of results) {
      const a = entry.assignment;
      if (!a) continue;

      drawCtx.save();
      if (a.kind === 'pick') {
        if (a.winner) {
          // Single brief pulse on reveal
          if (pulseT < 1) {
            drawCtx.strokeStyle = `rgba(34, 211, 238, ${(1 - pulseT) * 0.7})`;
            drawCtx.lineWidth = 6;
            drawCtx.beginPath();
            drawCtx.arc(entry.x, entry.y, r + 6 + pulseT * 28, 0, Math.PI * 2);
            drawCtx.stroke();
          }
          drawCtx.strokeStyle = PICK_WINNER_COLOR;
          drawCtx.lineWidth = 9;
          drawCtx.beginPath();
          drawCtx.arc(entry.x, entry.y, r + 2, 0, Math.PI * 2);
          drawCtx.stroke();
        } else {
          // Dim non-winners
          drawCtx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
          drawCtx.lineWidth = 3;
          drawCtx.beginPath();
          drawCtx.arc(entry.x, entry.y, r - 4, 0, Math.PI * 2);
          drawCtx.stroke();
        }
      } else if (a.kind === 'team') {
        const col = TEAM_COLORS[a.colorIndex % TEAM_COLORS.length];
        drawCtx.strokeStyle = col;
        drawCtx.lineWidth = 7;
        drawCtx.beginPath();
        drawCtx.arc(entry.x, entry.y, r, 0, Math.PI * 2);
        drawCtx.stroke();
      } else {
        const isFirst = a.rank === 1;
        drawCtx.strokeStyle = isFirst ? '#facc15' : '#e2e8f0';
        drawCtx.lineWidth = isFirst ? 8 : 5;
        drawCtx.beginPath();
        drawCtx.arc(entry.x, entry.y, r + (isFirst ? 3 : 0), 0, Math.PI * 2);
        drawCtx.stroke();
      }
      drawCtx.restore();
    }

    // Draw offset high-contrast badges + short connector line when needed
    for (const b of laidOut) {
      const { entry, a, bx, by, badgeW, badgeH } = b;
      const dx = bx - entry.x;
      const dy = by - entry.y;
      const dist = Math.hypot(dx, dy) || 1;
      const color =
        a.kind === 'pick'
          ? PICK_WINNER_COLOR
          : a.kind === 'team'
          ? TEAM_COLORS[a.colorIndex % TEAM_COLORS.length]
          : a.rank === 1
          ? '#facc15'
          : '#f8fafc';

      // Short connector line from ring edge to badge edge
      if (dist > r + 4) {
        drawCtx.save();
        drawCtx.strokeStyle = color;
        drawCtx.lineWidth = 3;
        drawCtx.globalAlpha = 0.85;
        drawCtx.beginPath();
        drawCtx.moveTo(entry.x + (dx / dist) * r, entry.y + (dy / dist) * r);
        drawCtx.lineTo(bx - (dx / dist) * (badgeW * 0.45), by - (dy / dist) * (badgeH * 0.45));
        drawCtx.stroke();
        drawCtx.restore();
      }

      drawCtx.save();
      drawCtx.fillStyle = color;
      drawCtx.strokeStyle = '#061021';
      drawCtx.lineWidth = 3.5;
      drawRoundedRect(drawCtx, bx - badgeW / 2, by - badgeH / 2, badgeW, badgeH, badgeW * 0.34);
      drawCtx.fill();
      drawCtx.stroke();

      drawCtx.fillStyle = '#061021';
      drawCtx.textAlign = 'center';
      drawCtx.textBaseline = 'middle';

      if (a.kind === 'pick') {
        drawCtx.font = '900 24px -apple-system, BlinkMacSystemFont, sans-serif';
        drawCtx.fillText('✓', bx, by + 1);
      } else if (a.kind === 'team') {
        drawCtx.font = '900 23px -apple-system, BlinkMacSystemFont, sans-serif';
        drawCtx.fillText(a.label, bx, by + 1);
      } else {
        drawCtx.font = a.rank === 1 ? '900 28px -apple-system, BlinkMacSystemFont, sans-serif' : '900 22px -apple-system, BlinkMacSystemFont, sans-serif';
        drawCtx.fillText(String(a.rank), bx, by + 1);
      }
      drawCtx.restore();
    }
  }

  function toLocalCoords(e) {
    const rect = surface.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  // Pointer Events only (no duplicate mouse/touch handlers)
  surface.addEventListener('pointerdown', (e) => {
    if (helpOpen) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      surface.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture isn't supported for this event
    }
    const { x, y } = toLocalCoords(e);
    machine.pointerDown(e.pointerId, x, y);
  }, { signal });

  surface.addEventListener('pointermove', (e) => {
    if (helpOpen) return;
    const { x, y } = toLocalCoords(e);
    if (machine.pointerMove(e.pointerId, x, y)) {
      scheduleRender();
    }
  }, { signal });

  function handlePointerEnd(e) {
    machine.pointerEnd(e.pointerId);
  }

  surface.addEventListener('pointerup', handlePointerEnd, { signal });
  surface.addEventListener('pointercancel', handlePointerEnd, { signal });
  surface.addEventListener('lostpointercapture', handlePointerEnd, { signal });

  // Suppress long-press context menu on the play surface only
  surface.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  }, { signal });

  // Abort round safely on page hide, focus loss, or orientation change
  window.addEventListener('pagehide', () => machine.abortRound('pagehide'), { signal });
  window.addEventListener('blur', () => machine.abortRound('blur'), { signal });
  window.addEventListener('orientationchange', () => machine.abortRound('orientationchange'), { signal });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && helpOpen) {
      e.preventDefault();
      closeHelp();
    }
  }, { signal });

  root.append(surface, topBar, statusPill, centerPrompt, bottomBar, liveRegion, helpBackdrop);
  container.appendChild(root);

  sizeSurface();
  syncUI(machine.getSnapshot());
  scheduleRender();

  return {
    resize(w, h) {
      width = w;
      height = h;
      sizeSurface();
      scheduleRender();
    },
    reset() {
      machine.abortRound('reset');
      syncUI(machine.getSnapshot());
      scheduleRender();
    },
    destroy() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      machine.destroy();
      root.remove();
      ctx.canvas.style.display = prevCanvasDisplay;
    },
  };
}
