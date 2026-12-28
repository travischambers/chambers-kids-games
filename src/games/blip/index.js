import './style.css';
import {
  STARTER_PACKS,
  getEligibleCategoryIds,
  getMixSummary,
} from './catalog.js';
import {
  loadPreferences,
  savePreferences,
  resetPreferences,
} from './preferences.js';
import {
  DEFAULT_NAMES,
  MAX_PLAYERS,
  MIN_PLAYERS,
  createSessionState,
  deriveViewModel,
  sessionReducer,
  validateRoster,
} from './engine.js';

export const meta = {
  id: 'blip',
  name: 'Blip',
  icon: '🔴',
  blurb: 'One-phone party game. Everyone gets the secret word except the Blip!',
  accent: '#38bdf8',
  authors: ['Family'],
  category: 'battles',
  order: 23,
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function createBlipDots({ large = false, animating = false, count = 4 } = {}) {
  const wrap = el('span', `blip-dots${large ? ' is-large' : ''}${animating ? ' is-animating' : ''}`);
  wrap.setAttribute('aria-hidden', 'true');
  const blipIdx = Math.min(count - 1, Math.floor(count / 2));
  for (let i = 0; i < count; i += 1) {
    wrap.appendChild(el('span', `blip-dot${i === blipIdx ? ' is-blip' : ''}`));
  }
  return wrap;
}

function makeButton(label, className, onClick, attrs = {}) {
  const btn = el('button', className, label);
  btn.type = 'button';
  for (const [k, v] of Object.entries(attrs)) {
    if (v === true) btn.setAttribute(k, '');
    else if (v !== false && v !== null && v !== undefined) btn.setAttribute(k, String(v));
  }
  if (onClick) btn.addEventListener('click', onClick);
  return btn;
}

export function mount(ctx) {
  const { container, signal } = ctx;
  const prevCanvasDisplay = ctx.canvas.style.display;
  ctx.canvas.style.display = 'none';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const initialState = createSessionState({ packs: STARTER_PACKS, rawNames: DEFAULT_NAMES });
  const allCatIds = initialState.catalog.allCategoryIds;
  const prefs = loadPreferences(allCatIds);

  let state = createSessionState({
    packs: STARTER_PACKS,
    selectedCategoryIds: prefs.selectedCategoryIds,
    easyOnly: prefs.easyOnly,
    drawMode: prefs.drawMode,
    keepScore: prefs.keepScore,
    revealMode: prefs.revealMode,
    blipKnowsCategory: prefs.blipKnowsCategory,
    rawNames: DEFAULT_NAMES,
  });

  // UI-only ephemeral state
  let searchQuery = '';
  let chooseSearchQuery = '';
  let expandedPackIds = new Set();
  let expandedPreviewCatIds = new Set();
  let walkthroughOpen = !prefs.walkthroughSeen;
  let walkthroughSeen = prefs.walkthroughSeen;
  let confirmDialog = null;
  let revealTimer = null;
  let recapResolvedAnimDone = false;
  let lastRecapRoundId = null;
  let lastFocusTarget = null;

  function persistPrefs() {
    savePreferences(
      {
        selectedCategoryIds: state.mix.selectedCategoryIds,
        easyOnly: state.mix.easyOnly,
        drawMode: state.mix.drawMode,
        keepScore: state.mix.keepScore,
        revealMode: state.mix.revealMode,
        blipKnowsCategory: state.mix.blipKnowsCategory,
        walkthroughSeen,
      },
      allCatIds
    );
  }

  function dispatch(action) {
    const prevPhase = state.phase;
    state = sessionReducer(state, action);
    if (prevPhase !== state.phase) {
      if (state.phase === 'recap' && state.recap?.roundId !== lastRecapRoundId) {
        lastRecapRoundId = state.recap?.roundId ?? null;
        recapResolvedAnimDone = Boolean(prefersReducedMotion);
        clearTimeout(revealTimer);
        if (!prefersReducedMotion) {
          revealTimer = setTimeout(() => {
            recapResolvedAnimDone = true;
            render();
          }, 950);
        }
      }
      if (state.phase !== 'recap') {
        clearTimeout(revealTimer);
        revealTimer = null;
      }
    }
    render();
  }

  function coverPrivateOnInterruption() {
    if (state.phase === 'peek') {
      state = sessionReducer(state, { type: 'COVER_PRIVATE' });
      render();
    }
  }

  function openWalkthrough() {
    lastFocusTarget = document.activeElement;
    walkthroughOpen = true;
    renderModal();
  }

  function closeWalkthrough() {
    walkthroughOpen = false;
    if (!walkthroughSeen) {
      walkthroughSeen = true;
      persistPrefs();
    }
    renderModal();
    if (lastFocusTarget && typeof lastFocusTarget.focus === 'function') {
      lastFocusTarget.focus();
    }
  }

  function openConfirm(cfg) {
    lastFocusTarget = document.activeElement;
    confirmDialog = cfg;
    renderModal();
  }

  function closeConfirm() {
    confirmDialog = null;
    renderModal();
    if (lastFocusTarget && typeof lastFocusTarget.focus === 'function') {
      lastFocusTarget.focus();
    }
  }

  const root = el('div', 'blip-root');
  root.setAttribute('aria-label', 'Blip party game');

  const topbar = el('header', 'blip-topbar');
  const brand = el('div', 'blip-brand');
  brand.append(createBlipDots({ count: 4 }), el('span', 'blip-wordmark', 'Blip'));

  const topActions = el('div', 'blip-topbar-actions');
  const btnHowTo = makeButton('How to play', 'blip-btn blip-btn-ghost blip-btn-compact', openWalkthrough);
  const btnRestart = makeButton('Restart', 'blip-btn blip-btn-ghost blip-btn-compact', () => {
    openConfirm({
      title: 'Restart this round?',
      body: 'This round will end with zero points and draw a fresh category. Played categories stay counted.',
      confirmLabel: 'Restart round',
      isDanger: true,
      onConfirm: () => {
        closeConfirm();
        dispatch({ type: 'ABANDON_ROUND' });
      },
    });
  });
  topbar.append(brand, topActions);

  const scroll = el('div', 'blip-scroll');
  const dock = el('div', 'blip-dock');
  const dockInner = el('div', 'blip-dock-inner');
  dock.appendChild(dockInner);

  const modalHost = el('div');
  const liveRegion = el('div', 'blip-sr-only');
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('aria-atomic', 'true');

  root.append(topbar, scroll, dock, modalHost, liveRegion);
  container.appendChild(root);

  window.addEventListener('blur', coverPrivateOnInterruption, { signal });
  window.addEventListener('pagehide', coverPrivateOnInterruption, { signal });
  window.addEventListener('orientationchange', coverPrivateOnInterruption, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) coverPrivateOnInterruption();
    },
    { signal }
  );

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        if (confirmDialog) {
          e.preventDefault();
          closeConfirm();
        } else if (walkthroughOpen) {
          e.preventDefault();
          closeWalkthrough();
        }
      }
    },
    { signal }
  );

  function announce(msg) {
    if (!msg) return;
    liveRegion.textContent = '';
    setTimeout(() => {
      liveRegion.textContent = msg;
    }, 10);
  }

  function renderTopActions() {
    topActions.innerHTML = '';
    if (state.phase === 'setup' || state.phase === 'category' || state.phase === 'recap') {
      topActions.appendChild(btnHowTo);
    } else {
      topActions.appendChild(btnRestart);
    }
  }

  function renderModal() {
    modalHost.innerHTML = '';
    if (confirmDialog) {
      const backdrop = el('div', 'blip-modal-backdrop');
      const modal = el('div', 'blip-modal');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'blip-confirm-title');

      const title = el('h2', 'blip-heading', confirmDialog.title);
      title.id = 'blip-confirm-title';
      const body = el('p', 'blip-text', confirmDialog.body);

      const row = el('div', 'blip-dock-row');
      const cancelBtn = makeButton('Cancel', 'blip-btn blip-btn-ghost', closeConfirm);
      const okBtn = makeButton(
        confirmDialog.confirmLabel,
        `blip-btn ${confirmDialog.isDanger ? 'blip-btn-danger' : 'blip-btn-primary'}`,
        confirmDialog.onConfirm
      );
      row.append(cancelBtn, okBtn);
      modal.append(title, body, row);
      backdrop.appendChild(modal);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeConfirm();
      });
      modalHost.appendChild(backdrop);
      cancelBtn.focus();
      return;
    }

    if (walkthroughOpen) {
      const backdrop = el('div', 'blip-modal-backdrop');
      const modal = el('div', 'blip-modal');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'blip-howto-title');

      const header = el('div', 'blip-toggle-row');
      const title = el('h2', 'blip-heading', 'How to play');
      title.id = 'blip-howto-title';
      const closeX = makeButton('Skip', 'blip-btn blip-btn-ghost blip-btn-compact', closeWalkthrough);
      header.append(title, closeX);

      const intro = el(
        'p',
        'blip-text',
        'One phone for 3–12 players sitting together. Everyone gets the secret word except one player — the BLIP!'
      );

      const steps = el('ol', 'blip-walk-steps');
      const stepItems = [
        ['Pass and peek.', ' Tap to reveal your card. Everyone else sees the secret word (like OCTOPUS). One player sees 🔴 BLIP. Tap to hide, then pass.'],
        ['Give one-word clues.', ' Starting with the named player, go clockwise. Each person gives one word aloud. The Blip tries to blend in!'],
        ['Vote for the Blip.', ' Talk it over, count down, and point at the same time. Nobody votes for themselves. A tie means the Blip escapes.'],
        ['One last guess.', ' If caught, the Blip gets one chance to guess the secret word aloud before it is revealed.'],
      ];
      for (const [lead, rest] of stepItems) {
        const li = el('li');
        li.append(el('strong', null, lead), document.createTextNode(rest));
        steps.appendChild(li);
      }

      const modeNote = el(
        'p',
        'blip-muted',
        'Easy mode (default): the Blip sees the category. Hard mode: the Blip knows nothing!'
      );

      const srNote = el(
        'p',
        'blip-muted',
        'Screen reader tip: use headphones during private pass turns so others do not hear your card.'
      );

      const gotIt = makeButton("Got it, let's play", 'blip-btn blip-btn-primary', closeWalkthrough);
      modal.append(header, intro, steps, modeNote, srNote, gotIt);
      backdrop.appendChild(modal);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeWalkthrough();
      });
      modalHost.appendChild(backdrop);
      gotIt.focus();
    }
  }

  function renderSetup() {
    const rosterCheck = validateRoster(state.rawNames);
    const summary = getMixSummary(state.catalog.packs, state.mix.selectedCategoryIds, state.mix.easyOnly);
    const eligibleIds = getEligibleCategoryIds(state.catalog.packs, state.mix.selectedCategoryIds, state.mix.easyOnly);

    // 1. Player count card
    const count = state.rawNames.length;
    const playersCard = el('section', 'blip-card blip-card-center');
    playersCard.setAttribute('aria-label', 'Number of players');
    playersCard.appendChild(el('h2', 'blip-subheading', 'Players'));

    const stepper = el('div', 'blip-count-stepper');
    const minusBtn = makeButton('−', 'blip-btn blip-count-btn', () => {
      if (count <= MIN_PLAYERS) return;
      dispatch({ type: 'SET_PLAYER_COUNT', count: count - 1 });
    }, { 'aria-label': 'Decrease players', disabled: count <= MIN_PLAYERS });

    const countVal = el('div', 'blip-count-value', String(count));
    countVal.setAttribute('aria-live', 'polite');

    const plusBtn = makeButton('+', 'blip-btn blip-count-btn', () => {
      if (count >= MAX_PLAYERS) return;
      dispatch({ type: 'SET_PLAYER_COUNT', count: count + 1 });
    }, { 'aria-label': 'Increase players', disabled: count >= MAX_PLAYERS });

    stepper.append(minusBtn, countVal, plusBtn);
    playersCard.append(stepper, el('p', 'blip-muted', `${MIN_PLAYERS}–${MAX_PLAYERS} players. Pass the phone in seating order.`));

    // 2. Game options card
    const optionsCard = el('section', 'blip-card');
    optionsCard.setAttribute('aria-label', 'Round options');

    optionsCard.appendChild(el('h2', 'blip-subheading', 'Blip mode'));
    const blipModeSeg = el('div', 'blip-seg');
    for (const [val, label] of [
      [true, 'Easy (knows category)'],
      [false, 'Hard (knows nothing)'],
    ]) {
      blipModeSeg.appendChild(
        makeButton(
          label,
          `blip-btn blip-btn-compact${state.mix.blipKnowsCategory === val ? ' is-selected' : ''}`,
          () => {
            state = sessionReducer(state, { type: 'UPDATE_MIX', mix: { blipKnowsCategory: val } });
            persistPrefs();
            render();
          },
          { 'aria-pressed': String(state.mix.blipKnowsCategory === val) }
        )
      );
    }
    optionsCard.appendChild(blipModeSeg);

    optionsCard.appendChild(el('hr', 'blip-divider'));
    optionsCard.appendChild(el('h2', 'blip-subheading', 'How to pick categories'));
    const modeSeg = el('div', 'blip-seg');
    for (const [id, label] of [
      ['surprise', 'Surprise me'],
      ['pick3', 'Pick of three'],
      ['choose', 'Choose a category'],
    ]) {
      modeSeg.appendChild(
        makeButton(
          label,
          `blip-btn blip-btn-compact${state.mix.drawMode === id ? ' is-selected' : ''}`,
          () => {
            state = sessionReducer(state, { type: 'UPDATE_MIX', mix: { drawMode: id } });
            persistPrefs();
            render();
          },
          { 'aria-pressed': String(state.mix.drawMode === id) }
        )
      );
    }
    optionsCard.appendChild(modeSeg);

    optionsCard.appendChild(el('hr', 'blip-divider'));
    optionsCard.appendChild(el('h2', 'blip-subheading', 'Scoring'));
    const scoreSeg = el('div', 'blip-seg');
    for (const [val, label] of [
      [false, 'Just play'],
      [true, 'Keep score'],
    ]) {
      scoreSeg.appendChild(
        makeButton(
          label,
          `blip-btn blip-btn-compact${state.mix.keepScore === val ? ' is-selected' : ''}`,
          () => {
            state = sessionReducer(state, { type: 'UPDATE_MIX', mix: { keepScore: val } });
            persistPrefs();
            render();
          },
          { 'aria-pressed': String(state.mix.keepScore === val) }
        )
      );
    }
    optionsCard.appendChild(scoreSeg);

    optionsCard.appendChild(el('hr', 'blip-divider'));
    optionsCard.appendChild(el('h2', 'blip-subheading', 'Private peek control'));
    const peekSeg = el('div', 'blip-seg');
    for (const [val, label] of [
      ['tap', 'Tap to reveal'],
      ['hold', 'Hold to reveal'],
    ]) {
      peekSeg.appendChild(
        makeButton(
          label,
          `blip-btn blip-btn-compact${state.mix.revealMode === val ? ' is-selected' : ''}`,
          () => {
            state = sessionReducer(state, { type: 'UPDATE_MIX', mix: { revealMode: val } });
            persistPrefs();
            render();
          },
          { 'aria-pressed': String(state.mix.revealMode === val) }
        )
      );
    }
    optionsCard.appendChild(peekSeg);
    optionsCard.appendChild(
      el('p', 'blip-muted', 'Screen reader tip: use headphones for private turns.')
    );

    // 3. Your mix card
    const mixCard = el('section', 'blip-card');
    mixCard.setAttribute('aria-label', 'Your mix');

    const mixHead = el('div', 'blip-toggle-row');
    mixHead.append(
      el('h2', 'blip-subheading', 'Your mix'),
      makeButton('Reset defaults', 'blip-btn blip-btn-ghost blip-btn-compact', () => {
        const defaults = resetPreferences(allCatIds);
        searchQuery = '';
        state = sessionReducer(state, {
          type: 'UPDATE_MIX',
          mix: {
            selectedCategoryIds: defaults.selectedCategoryIds,
            easyOnly: defaults.easyOnly,
            drawMode: defaults.drawMode,
            keepScore: defaults.keepScore,
            revealMode: defaults.revealMode,
            blipKnowsCategory: defaults.blipKnowsCategory,
          },
        });
        render();
      })
    );
    mixCard.appendChild(mixHead);

    const summaryEl = el(
      'div',
      'blip-mix-summary',
      `${summary.packs} ${summary.packs === 1 ? 'pack' : 'packs'} · ${summary.categories} ${
        summary.categories === 1 ? 'category' : 'categories'
      } · ${summary.pairs} ${summary.pairs === 1 ? 'pair' : 'pairs'}`
    );
    mixCard.appendChild(summaryEl);

    const toolRow = el('div', 'blip-row-wrap');
    toolRow.append(
      makeButton('All', 'blip-btn blip-btn-compact', () => {
        state = sessionReducer(state, {
          type: 'UPDATE_MIX',
          mix: { selectedCategoryIds: [...allCatIds] },
        });
        persistPrefs();
        render();
      }),
      makeButton('Clear', 'blip-btn blip-btn-compact', () => {
        state = sessionReducer(state, {
          type: 'UPDATE_MIX',
          mix: { selectedCategoryIds: [] },
        });
        persistPrefs();
        render();
      }),
      makeButton(
        state.mix.easyOnly ? 'Easy only: On' : 'Easy only',
        `blip-btn blip-btn-compact${state.mix.easyOnly ? ' is-selected' : ''}`,
        () => {
          state = sessionReducer(state, {
            type: 'UPDATE_MIX',
            mix: { easyOnly: !state.mix.easyOnly },
          });
          persistPrefs();
          render();
        },
        { 'aria-pressed': String(state.mix.easyOnly) }
      )
    );
    mixCard.appendChild(toolRow);

    const searchInput = el('input', 'blip-input');
    searchInput.type = 'search';
    searchInput.value = searchQuery;
    searchInput.placeholder = 'Search categories...';
    searchInput.setAttribute('aria-label', 'Search categories');
    const packList = el('div', 'blip-pack-list');
    const filterCount = el('div', 'blip-muted');

    function renderPackList() {
      packList.innerHTML = '';
      const q = searchQuery.trim().toLowerCase();
      const selectedSet = new Set(state.mix.selectedCategoryIds);
      let shownCats = 0;

      for (const pack of state.catalog.packs) {
        const visibleCats = pack.categories.filter((cat) => {
          if (state.mix.easyOnly && cat.level !== 'easy') return false;
          if (!q) return true;
          return (
            cat.label.toLowerCase().includes(q) || pack.label.toLowerCase().includes(q)
          );
        });
        if (visibleCats.length === 0) continue;
        shownCats += visibleCats.length;

        const packEligible = state.mix.easyOnly
          ? pack.categories.filter((c) => c.level === 'easy')
          : pack.categories;
        const selectedInPack = packEligible.filter((c) => selectedSet.has(c.id)).length;
        const allChecked = packEligible.length > 0 && selectedInPack === packEligible.length;
        const someChecked = selectedInPack > 0 && selectedInPack < packEligible.length;

        const packEl = el('div', 'blip-pack');
        const header = el('div', 'blip-pack-header');

        const lbl = el('label', 'blip-check-label');
        const cb = el('input', 'blip-checkbox');
        cb.type = 'checkbox';
        cb.checked = allChecked;
        cb.indeterminate = someChecked;
        cb.addEventListener('change', () => {
          const next = new Set(state.mix.selectedCategoryIds);
          if (cb.checked) {
            for (const c of packEligible) next.add(c.id);
          } else {
            for (const c of packEligible) next.delete(c.id);
          }
          state = sessionReducer(state, {
            type: 'UPDATE_MIX',
            mix: { selectedCategoryIds: Array.from(next) },
          });
          persistPrefs();
          render();
        });
        lbl.append(
          cb,
          el('span', 'blip-pack-title', pack.label),
          el('span', 'blip-pack-meta', `${selectedInPack}/${packEligible.length}`)
        );

        const isExpanded = expandedPackIds.has(pack.id) || Boolean(q);
        const expBtn = makeButton(
          isExpanded ? '▾' : '▸',
          'blip-btn blip-btn-ghost blip-expand-btn',
          () => {
            if (expandedPackIds.has(pack.id)) expandedPackIds.delete(pack.id);
            else expandedPackIds.add(pack.id);
            renderPackList();
          },
          { 'aria-expanded': String(isExpanded), 'aria-label': `${isExpanded ? 'Collapse' : 'Expand'} ${pack.label}` }
        );

        header.append(lbl, expBtn);
        packEl.appendChild(header);

        if (isExpanded) {
          const catList = el('div', 'blip-cat-list');
          for (const cat of visibleCats) {
            const catItem = el('div', 'blip-cat-item');
            const catRow = el('div', 'blip-cat-row');

            const cLbl = el('label', 'blip-check-label');
            const cCb = el('input', 'blip-checkbox');
            cCb.type = 'checkbox';
            cCb.checked = selectedSet.has(cat.id);
            cCb.addEventListener('change', () => {
              const next = new Set(state.mix.selectedCategoryIds);
              if (cCb.checked) next.add(cat.id);
              else next.delete(cat.id);
              state = sessionReducer(state, {
                type: 'UPDATE_MIX',
                mix: { selectedCategoryIds: Array.from(next) },
              });
              persistPrefs();
              render();
            });
            const badge = el('span', `blip-badge${cat.level === 'tricky' ? ' is-tricky' : ''}`, cat.level === 'tricky' ? 'Tricky' : 'Easy');
            cLbl.append(cCb, el('span', 'blip-cat-title', cat.label), badge);

            const prevOpen = expandedPreviewCatIds.has(cat.id);
            const prevBtn = makeButton(
              prevOpen ? 'Hide' : 'Words',
              'blip-btn blip-btn-ghost blip-btn-compact',
              () => {
                if (expandedPreviewCatIds.has(cat.id)) expandedPreviewCatIds.delete(cat.id);
                else expandedPreviewCatIds.add(cat.id);
                renderPackList();
              },
              { 'aria-expanded': String(prevOpen), 'aria-label': `${prevOpen ? 'Hide' : 'Preview'} words for ${cat.label}` }
            );
            catRow.append(cLbl, prevBtn);
            catItem.appendChild(catRow);

            if (prevOpen) {
              const pv = el('div', 'blip-pair-preview');
              for (const p of cat.pairs) {
                pv.appendChild(el('div', null, `${p.words[0]} · ${p.words[1]}`));
              }
              catItem.appendChild(pv);
            }

            catList.appendChild(catItem);
          }
          packEl.appendChild(catList);
        }

        packList.appendChild(packEl);
      }

      if (shownCats === 0) {
        packList.appendChild(el('p', 'blip-muted', 'No categories match your filter.'));
      }
      filterCount.textContent = `Showing ${shownCats} ${shownCats === 1 ? 'category' : 'categories'}${state.mix.easyOnly ? ' (Easy only — tricky selections saved)' : ''}`;
    }

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      renderPackList();
    });

    mixCard.append(searchInput, filterCount, packList);
    renderPackList();

    scroll.append(playersCard, optionsCard, mixCard);

    const playBtn = makeButton(
      eligibleIds.length === 0 ? 'Select at least one category' : 'Play',
      'blip-btn blip-btn-primary',
      () => {
        dispatch({ type: 'START_GAME' });
      },
      { disabled: !rosterCheck.ok || eligibleIds.length === 0 }
    );
    dockInner.appendChild(playBtn);
  }

  function renderCategory() {
    const vm = deriveViewModel(state);
    const card = el('section', 'blip-card');

    if (vm.offerCategoryIds.length === 0) {
      card.append(
        el('h1', 'blip-heading', 'No categories selected'),
        el('p', 'blip-text', 'Go back to Your mix and select at least one category.')
      );
      scroll.appendChild(card);
      dockInner.appendChild(
        makeButton('Change mix', 'blip-btn blip-btn-primary', () => dispatch({ type: 'CHANGE_MIX' }))
      );
      return;
    }

    if (vm.drawMode === 'surprise' || vm.offerAutoSelected) {
      const cat = state.catalog.categoriesById.get(vm.selectedOfferId || vm.offerCategoryIds[0]);
      card.classList.add('blip-card-center');
      if (vm.blipKnowsCategory) {
        card.append(
          el('span', 'blip-badge', cat.packLabel),
          el('h1', 'blip-heading', cat.label),
          el('span', `blip-badge${cat.level === 'tricky' ? ' is-tricky' : ''}`, cat.level === 'tricky' ? 'Tricky' : 'Easy'),
          el('p', 'blip-text', 'Easy mode: the Blip knows this category. Tap Deal to pass!')
        );
      } else {
        card.append(
          el('span', 'blip-badge is-tricky', 'Hard mode'),
          el('h1', 'blip-heading', 'Secret category ready'),
          el('p', 'blip-text', 'The Blip knows nothing! Tap Deal to pass privately.')
        );
      }
      scroll.appendChild(card);

      const row = el('div', 'blip-dock-row');
      row.append(
        makeButton('Change mix', 'blip-btn blip-btn-ghost', () => dispatch({ type: 'CHANGE_MIX' })),
        makeButton('Deal', 'blip-btn blip-btn-primary', () => dispatch({ type: 'DEAL', categoryId: cat.id }))
      );
      dockInner.appendChild(row);
      return;
    }

    if (vm.drawMode === 'pick3') {
      card.append(
        el('h1', 'blip-heading', 'Pick a category'),
        el('p', 'blip-text', 'Vote aloud on one card, or let Blip break a tie.')
      );

      const list = el('div', 'blip-offer-list');
      for (const id of vm.offerCategoryIds) {
        const cat = state.catalog.categoriesById.get(id);
        const isSel = vm.selectedOfferId === id;
        const btn = el('button', `blip-offer-card${isSel ? ' is-selected' : ''}`);
        btn.type = 'button';
        btn.setAttribute('aria-pressed', String(isSel));
        const nameEl = el('span', 'blip-offer-name', cat.label);
        const packMeta = el('span', 'blip-offer-pack');
        packMeta.append(
          document.createTextNode(cat.packLabel),
          el('span', `blip-badge${cat.level === 'tricky' ? ' is-tricky' : ''}`, cat.level === 'tricky' ? 'Tricky' : 'Easy')
        );
        btn.append(nameEl, packMeta);
        btn.addEventListener('click', () => dispatch({ type: 'SELECT_OFFER', categoryId: id }));
        list.appendChild(btn);
      }
      card.appendChild(list);
      card.appendChild(
        makeButton('Pick for us', 'blip-btn blip-btn-ghost', () => dispatch({ type: 'PICK_FOR_US' }))
      );
      scroll.appendChild(card);

      const row = el('div', 'blip-dock-row');
      row.append(
        makeButton('Change mix', 'blip-btn blip-btn-ghost', () => dispatch({ type: 'CHANGE_MIX' })),
        makeButton('Deal', 'blip-btn blip-btn-primary', () => dispatch({ type: 'DEAL' }), {
          disabled: !vm.selectedOfferId,
        })
      );
      dockInner.appendChild(row);
      return;
    }

    // Choose a category mode
    card.append(
      el('h1', 'blip-heading', 'Choose a category'),
      el('p', 'blip-text', 'Pick any category from your mix.')
    );
    const search = el('input', 'blip-input');
    search.type = 'search';
    search.value = chooseSearchQuery;
    search.placeholder = 'Search active mix...';
    search.setAttribute('aria-label', 'Search active mix');
    const list = el('div', 'blip-offer-list');

    function renderChooseList() {
      list.innerHTML = '';
      const q = chooseSearchQuery.trim().toLowerCase();
      for (const id of vm.offerCategoryIds) {
        const cat = state.catalog.categoriesById.get(id);
        if (q && !cat.label.toLowerCase().includes(q) && !cat.packLabel.toLowerCase().includes(q)) {
          continue;
        }
        const isSel = vm.selectedOfferId === id;
        const btn = el('button', `blip-offer-card${isSel ? ' is-selected' : ''}`);
        btn.type = 'button';
        btn.setAttribute('aria-pressed', String(isSel));
        const nameEl = el('span', 'blip-offer-name', cat.label);
        const packMeta = el('span', 'blip-offer-pack');
        packMeta.append(
          document.createTextNode(cat.packLabel),
          el('span', `blip-badge${cat.level === 'tricky' ? ' is-tricky' : ''}`, cat.level === 'tricky' ? 'Tricky' : 'Easy')
        );
        btn.append(nameEl, packMeta);
        btn.addEventListener('click', () => dispatch({ type: 'SELECT_OFFER', categoryId: id }));
        list.appendChild(btn);
      }
    }

    search.addEventListener('input', () => {
      chooseSearchQuery = search.value;
      renderChooseList();
    });

    renderChooseList();
    card.append(search, list);
    scroll.appendChild(card);

    const row = el('div', 'blip-dock-row');
    row.append(
      makeButton('Change mix', 'blip-btn blip-btn-ghost', () => dispatch({ type: 'CHANGE_MIX' })),
      makeButton('Deal', 'blip-btn blip-btn-primary', () => dispatch({ type: 'DEAL' }), {
        disabled: !vm.selectedOfferId,
      })
    );
    dockInner.appendChild(row);
  }

  function renderPass(vm) {
    const card = el('section', 'blip-card blip-card-center');
    card.append(
      el('span', 'blip-badge is-neutral', `Pass ${vm.seatNumber} of ${vm.totalSeats}`),
      el('p', 'blip-text', 'Hand the phone to'),
      el('h1', 'blip-pass-name', vm.playerName),
      el('p', 'blip-muted', 'Only look when it is your turn.')
    );
    scroll.appendChild(card);

    dockInner.appendChild(
      makeButton(`I'm ${vm.playerName}`, 'blip-btn blip-btn-primary', () =>
        dispatch({ type: 'READY_FOR_PEEK', seatIndex: state.activeSeatIndex })
      )
    );
  }

  function renderPeek(vm) {
    const isTapMode = state.mix.revealMode === 'tap';
    const card = el('section', 'blip-private-card');
    card.setAttribute('aria-label', vm.revealed ? 'Private role card' : 'Covered private card');

    const headerText = vm.categoryLabel ? `${vm.playerName} · ${vm.categoryLabel}` : vm.playerName;
    card.appendChild(el('span', 'blip-badge is-neutral', headerText));

    if (!vm.revealed) {
      // Zero answer/role text in DOM or accessibility tree when covered
      card.append(
        createBlipDots({ large: true, count: 4 }),
        el(
          'p',
          'blip-text',
          isTapMode
            ? 'Tap below to reveal your role.'
            : 'Press and hold below to peek. Release to hide.'
        )
      );
    } else if (vm.isBlip) {
      const wordRow = el('div', 'blip-word-row');
      wordRow.append(el('span', 'blip-red-dot'), el('div', 'blip-private-word', 'BLIP'));
      card.append(
        wordRow,
        el(
          'p',
          'blip-muted',
          vm.categoryLabel
            ? `Try to blend in! Category: ${vm.categoryLabel}`
            : 'Try to blend in! You know nothing.'
        )
      );
    } else {
      card.append(
        el('div', 'blip-private-role', 'Secret word'),
        el('div', 'blip-private-word', vm.word.toUpperCase())
      );
    }

    scroll.appendChild(card);

    if (isTapMode) {
      dockInner.appendChild(
        makeButton(
          vm.revealed ? 'Hide card' : 'Tap to reveal',
          'blip-btn',
          () =>
            dispatch({
              type: 'SET_PEEK_REVEALED',
              seatIndex: state.activeSeatIndex,
              revealed: !vm.revealed,
            }),
          { 'aria-pressed': String(vm.revealed) }
        )
      );
    } else {
      const holdBtn = el('button', 'blip-btn', vm.revealed ? 'Release to hide' : 'Press and hold to peek');
      holdBtn.type = 'button';
      holdBtn.setAttribute('aria-pressed', String(vm.revealed));

      const show = (e) => {
        e.preventDefault();
        try {
          holdBtn.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        if (!state.revealedCurrent) {
          dispatch({ type: 'SET_PEEK_REVEALED', seatIndex: state.activeSeatIndex, revealed: true });
        }
      };
      const hide = () => {
        if (state.revealedCurrent) {
          dispatch({ type: 'SET_PEEK_REVEALED', seatIndex: state.activeSeatIndex, revealed: false });
        }
      };

      holdBtn.addEventListener('pointerdown', show);
      holdBtn.addEventListener('pointerup', hide);
      holdBtn.addEventListener('pointercancel', hide);
      holdBtn.addEventListener('lostpointercapture', hide);
      holdBtn.addEventListener('pointerleave', hide);
      holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());
      holdBtn.addEventListener('keydown', (e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          dispatch({ type: 'SET_PEEK_REVEALED', seatIndex: state.activeSeatIndex, revealed: true });
        }
      });
      holdBtn.addEventListener('keyup', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          hide();
        }
      });

      dockInner.appendChild(holdBtn);
    }

    const isLast = state.activeSeatIndex + 1 >= state.players.length;
    dockInner.appendChild(
      makeButton(
        isLast ? 'Hide and play' : 'Hide and pass',
        'blip-btn blip-btn-primary',
        () => dispatch({ type: 'FINISH_PEEK', seatIndex: state.activeSeatIndex }),
        { disabled: !vm.hasPeeked || vm.revealed }
      )
    );
  }

  function renderClues(vm) {
    const card = el('section', 'blip-card blip-card-center');
    if (vm.categoryLabel) {
      card.appendChild(el('span', 'blip-badge', vm.categoryLabel));
    } else {
      card.appendChild(el('span', 'blip-badge is-tricky', 'Hard mode · Category hidden'));
    }
    card.append(
      el('p', 'blip-text', 'Put the phone down! First clue goes to'),
      el('h1', 'blip-pass-name', vm.starterName),
      el('div', 'blip-clue-arrow', '↻'),
      el('p', 'blip-text', 'Go clockwise. Everyone gives a one-word clue.'),
      el('p', 'blip-muted', 'The Blip tries to blend in!')
    );
    scroll.appendChild(card);

    dockInner.appendChild(
      makeButton('Vote for the Blip', 'blip-btn blip-btn-primary', () =>
        dispatch({ type: 'CLUES_DONE' })
      )
    );
  }

  function renderVote(vm) {
    const card = el('section', 'blip-card');
    if (vm.categoryLabel) {
      card.appendChild(el('span', 'blip-badge', vm.categoryLabel));
    }
    card.append(
      el('h1', 'blip-heading', 'Who is the Blip?'),
      el(
        'p',
        'blip-text',
        'Talk it over, count down 3–2–1, and point together. Nobody votes for themselves. Enter the name with the most votes.'
      )
    );

    const grid = el('div', 'blip-vote-grid');
    for (const p of vm.players) {
      const selected = vm.selectedVoteTarget === p.id;
      grid.appendChild(
        makeButton(
          p.name,
          `blip-btn${selected ? ' is-selected' : ''}`,
          () => dispatch({ type: 'SELECT_VOTE', target: p.id }),
          { 'aria-pressed': String(selected) }
        )
      );
    }
    const tieSelected = vm.selectedVoteTarget === 'TIE';
    grid.appendChild(
      makeButton(
        'Tie (Blip escapes)',
        `blip-btn${tieSelected ? ' is-selected' : ''}`,
        () => dispatch({ type: 'SELECT_VOTE', target: 'TIE' }),
        { 'aria-pressed': String(tieSelected) }
      )
    );
    card.appendChild(grid);
    scroll.appendChild(card);

    dockInner.appendChild(
      makeButton(
        'Confirm vote',
        'blip-btn blip-btn-primary',
        () => dispatch({ type: 'CONFIRM_VOTE' }),
        { disabled: !vm.selectedVoteTarget }
      )
    );
  }

  function renderBlipGuess(vm) {
    const card = el('section', 'blip-card blip-card-center');
    card.append(
      el('span', 'blip-badge', vm.categoryLabel),
      el('p', 'blip-text', 'You caught the Blip!'),
      el('h1', 'blip-pass-name', vm.blipName),
      el('p', 'blip-text', `${vm.blipName} gets one chance to guess the secret word aloud.`)
    );

    if (!vm.wordRevealed) {
      card.appendChild(
        el('p', 'blip-muted', 'Wait until they say their guess before showing the answer.')
      );
      scroll.appendChild(card);
      dockInner.appendChild(
        makeButton('Show secret word', 'blip-btn blip-btn-primary', () =>
          dispatch({ type: 'REVEAL_GUESS_WORD' })
        )
      );
      return;
    }

    card.append(
      el('hr', 'blip-divider'),
      el('div', 'blip-private-role', 'Secret word'),
      el('div', 'blip-private-word', vm.secretWord.toUpperCase()),
      el('p', 'blip-text', `Did ${vm.blipName} guess it?`)
    );
    scroll.appendChild(card);

    const row = el('div', 'blip-dock-row');
    row.append(
      makeButton('Nope', 'blip-btn', () => dispatch({ type: 'RESOLVE_BLIP_GUESS', correct: false })),
      makeButton('They got it!', 'blip-btn blip-btn-primary', () =>
        dispatch({ type: 'RESOLVE_BLIP_GUESS', correct: true })
      )
    );
    dockInner.appendChild(row);
  }

  function renderRecap(vm) {
    const r = vm.recap;
    if (!r) return;

    const card = el('section', 'blip-card blip-card-center');
    card.appendChild(el('span', 'blip-badge', r.categoryLabel));

    const revealBox = el('div', 'blip-recap-reveal');
    if (!recapResolvedAnimDone) {
      revealBox.append(
        createBlipDots({ large: true, animating: true, count: 4 }),
        el('p', 'blip-text', 'The Blip was...')
      );
    } else {
      revealBox.append(
        el('div', 'blip-muted', 'The Blip was'),
        el('h1', 'blip-pass-name', r.blipName)
      );
    }
    card.appendChild(revealBox);

    const outcomeLabel =
      r.voteOutcome === 'caught'
        ? 'Vote: Blip was caught'
        : r.voteOutcome === 'tie'
        ? 'Vote: Tie — Blip escaped'
        : 'Vote: Blip escaped';

    const grid = el('div', 'blip-recap-grid');
    const s1 = el('div', 'blip-recap-stat');
    s1.append(el('span', 'blip-recap-label', 'Secret word'), el('span', 'blip-recap-value', r.truthWord.toUpperCase()));

    const s2 = el('div', 'blip-recap-stat');
    s2.append(
      el('span', 'blip-recap-label', 'Round result'),
      el('span', 'blip-text', outcomeLabel)
    );
    if (r.voteOutcome === 'caught') {
      s2.appendChild(
        el('span', 'blip-text', r.blipGuessedRight ? 'Last-chance guess: Right!' : 'Last-chance guess: Wrong')
      );
    }

    grid.append(s1, s2);
    card.appendChild(grid);

    if (vm.keepScore) {
      const scoreHead = el('h2', 'blip-subheading', 'Scoreboard');
      const scoreList = el('div', 'blip-score-list');
      const leaderSet = new Set(vm.leaders.leaderIds);
      const sorted = [...vm.players].sort((a, b) => b.score - a.score);
      for (const p of sorted) {
        const isLeader = leaderSet.has(p.id) && vm.leaders.topScore > 0;
        const delta = r.deltas[p.id] ?? 0;
        const row = el('div', `blip-score-row${isLeader ? ' is-leader' : ''}`);
        const nameWrap = el('span', 'blip-score-name', `${p.name}${isLeader ? ' ★' : ''}`);
        const pts = el('span', null, `${p.score}${delta > 0 ? ` (+${delta})` : ''}`);
        row.append(nameWrap, pts);
        scoreList.appendChild(row);
      }
      card.append(el('hr', 'blip-divider'), scoreHead, scoreList);
    }

    scroll.appendChild(card);

    const rowTop = el('div', 'blip-dock-row');
    rowTop.append(
      makeButton('Change mix', 'blip-btn blip-btn-ghost', () => dispatch({ type: 'CHANGE_MIX' })),
      makeButton('Next round', 'blip-btn blip-btn-primary', () => dispatch({ type: 'NEXT_ROUND' }))
    );
    const endBtn = makeButton('End game', 'blip-btn blip-btn-ghost', () => {
      openConfirm({
        title: 'End this game?',
        body: 'Scores and round history will clear and you will return to setup. Your mix preferences stay saved.',
        confirmLabel: 'End game',
        isDanger: false,
        onConfirm: () => {
          closeConfirm();
          dispatch({ type: 'RESET_SESSION' });
        },
      });
    });
    dockInner.append(rowTop, endBtn);
  }

  let lastAnnouncedKey = '';
  function render() {
    scroll.innerHTML = '';
    dockInner.innerHTML = '';
    renderTopActions();

    const vm = deriveViewModel(state);
    if (vm.phase === 'setup') renderSetup();
    else if (vm.phase === 'category') renderCategory();
    else if (vm.phase === 'pass_peek') renderPass(vm);
    else if (vm.phase === 'peek') renderPeek(vm);
    else if (vm.phase === 'clues') renderClues(vm);
    else if (vm.phase === 'vote') renderVote(vm);
    else if (vm.phase === 'blip_guess') renderBlipGuess(vm);
    else if (vm.phase === 'recap') renderRecap(vm);

    renderModal();

    const key = `${vm.phase}-${state.activeSeatIndex}-${vm.revealed ?? ''}`;
    if (key !== lastAnnouncedKey) {
      lastAnnouncedKey = key;
      if (vm.phase === 'pass_peek') {
        announce(`Pass ${vm.seatNumber} of ${vm.totalSeats}. Hand the phone to ${vm.playerName}.`);
      } else if (vm.phase === 'clues') {
        announce(`First clue goes to ${vm.starterName}.`);
      } else if (vm.phase === 'vote') {
        announce('Time to vote. Who is the Blip?');
      } else if (vm.phase === 'blip_guess') {
        announce(`${vm.blipName} was caught and gets one guess.`);
      } else if (vm.phase === 'recap' && vm.recap) {
        announce(`The Blip was ${vm.recap.blipName}. The secret word was ${vm.recap.truthWord}.`);
      }
    }
  }

  render();

  return {
    reset() {
      if (state.phase === 'setup') {
        render();
        return;
      }
      openConfirm({
        title: 'Restart this round?',
        body: 'This round will end with zero points and draw a fresh category.',
        confirmLabel: 'Restart round',
        isDanger: true,
        onConfirm: () => {
          closeConfirm();
          dispatch({ type: 'ABANDON_ROUND' });
        },
      });
    },
    destroy() {
      clearTimeout(revealTimer);
      root.remove();
      ctx.canvas.style.display = prevCanvasDisplay;
    },
  };
}
