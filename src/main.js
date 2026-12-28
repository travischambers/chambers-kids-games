import { CONFIG } from './shared/config.js';
import { audio } from './shared/audio.js';

/**
 * Auto-discover every Game module in src/games/<slug>/index.js.
 * Adding a new game never requires editing this file.
 */
const discoveredModules = import.meta.glob('./games/*/index.js', { eager: true });

const GAMES = Object.entries(discoveredModules)
  .map(([path, mod]) => {
    if (!mod?.meta?.id || typeof mod.mount !== 'function') {
      console.warn(`[Arcade] Skipping invalid game module at ${path}`);
      return null;
    }
    return {
      meta: mod.meta,
      mount: mod.mount,
    };
  })
  .filter(Boolean)
  .sort((a, b) => {
    const orderA = a.meta.order ?? 100;
    const orderB = b.meta.order ?? 100;
    if (orderA !== orderB) return orderA - orderB;
    return a.meta.name.localeCompare(b.meta.name);
  });

const GAMES_BY_ID = new Map(GAMES.map((g) => [g.meta.id, g]));

const gameStage = document.getElementById('game-stage');
const homeScreen = document.getElementById('home-screen');
const gameGrid = document.getElementById('game-grid');
const crashScreen = document.getElementById('crash-screen');
const crashTitle = document.getElementById('crash-title');
const crashMessage = document.getElementById('crash-message');
const btnCrashRetry = document.getElementById('btn-crash-retry');
const btnCrashHome = document.getElementById('btn-crash-home');
const btnHome = document.getElementById('btn-home');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const btnMute = document.getElementById('btn-mute');
const btnFullscreen = document.getElementById('btn-fullscreen');

const arcade = {
  activeId: null,
  activeGame: null,
  activeInstance: null,
  activeCanvas: null,
  activeDrawCtx: null,
  activeAbort: null,
  crashedId: null,
  paused: false,
  width: window.innerWidth,
  height: window.innerHeight,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  rafId: null,
  lastFrameTime: 0,
  accumulatorMs: 0,
};

function sizeCanvas(canvas, drawCtx) {
  arcade.width = window.innerWidth;
  arcade.height = window.innerHeight;
  arcade.dpr = Math.min(window.devicePixelRatio || 1, 2);

  if (canvas && drawCtx) {
    canvas.width = Math.round(arcade.width * arcade.dpr);
    canvas.height = Math.round(arcade.height * arcade.dpr);
    canvas.style.width = `${arcade.width}px`;
    canvas.style.height = `${arcade.height}px`;
    drawCtx.setTransform(arcade.dpr, 0, 0, arcade.dpr, 0, 0);
  }
}

function showCrash(gameEntry, err) {
  console.error(`[Arcade] Crash in game "${gameEntry?.meta?.id}":`, err);
  const failedId = gameEntry?.meta?.id || arcade.activeId;
  unmountActiveGame();
  arcade.crashedId = failedId;
  if (crashTitle) {
    crashTitle.textContent = `Oops! ${gameEntry?.meta?.name || 'This game'} hit a snag.`;
  }
  if (crashMessage) {
    crashMessage.textContent = "Don't worry — all the other games are safe. You can try again or head back to the Arcade.";
  }
  crashScreen?.classList.remove('is-hidden');
}

function hideCrash() {
  arcade.crashedId = null;
  crashScreen?.classList.add('is-hidden');
}

function unmountActiveGame() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (arcade.activeAbort) {
    arcade.activeAbort.abort();
    arcade.activeAbort = null;
  }
  if (arcade.activeInstance?.destroy) {
    try {
      arcade.activeInstance.destroy();
    } catch (err) {
      console.error('[Arcade] Error during game destroy:', err);
    }
  }
  arcade.activeId = null;
  arcade.activeGame = null;
  arcade.activeInstance = null;
  arcade.activeCanvas = null;
  arcade.activeDrawCtx = null;
  if (gameStage) {
    gameStage.innerHTML = '';
  }
}

function openHome(updateUrl = true) {
  hideCrash();
  unmountActiveGame();
  setPaused(false);
  homeScreen?.classList.remove('is-hidden');
  if (updateUrl && window.history?.pushState) {
    window.history.pushState({ game: 'home' }, '', window.location.pathname);
  }
}

function launchGame(id, updateUrl = true) {
  const entry = GAMES_BY_ID.get(id);
  if (!entry) {
    openHome(updateUrl);
    return;
  }

  hideCrash();
  unmountActiveGame();
  setPaused(false);
  homeScreen?.classList.add('is-hidden');

  if (updateUrl && window.history?.pushState) {
    const nextUrl = `${window.location.pathname}?game=${encodeURIComponent(id)}`;
    window.history.pushState({ game: id }, '', nextUrl);
  }

  const abortController = new AbortController();
  const canvas = document.createElement('canvas');
  canvas.className = 'game-canvas';
  canvas.setAttribute('aria-label', `${entry.meta.name} canvas`);
  gameStage.appendChild(canvas);

  const drawCtx = canvas.getContext('2d');
  sizeCanvas(canvas, drawCtx);

  arcade.activeId = id;
  arcade.activeGame = entry;
  arcade.activeCanvas = canvas;
  arcade.activeDrawCtx = drawCtx;
  arcade.activeAbort = abortController;
  arcade.accumulatorMs = 0;

  try {
    const instance = entry.mount({
      canvas,
      ctx: drawCtx,
      container: gameStage,
      audio,
      width: arcade.width,
      height: arcade.height,
      signal: abortController.signal,
      onExit: () => openHome(true),
    });
    arcade.activeInstance = instance || {};
  } catch (err) {
    showCrash(entry, err);
  }
}

function resetActiveGame() {
  if (!arcade.activeGame) return;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  arcade.accumulatorMs = 0;
  try {
    if (typeof arcade.activeInstance?.reset === 'function') {
      arcade.activeInstance.reset();
    } else {
      launchGame(arcade.activeGame.meta.id, false);
    }
  } catch (err) {
    showCrash(arcade.activeGame, err);
  }
}

function setPaused(paused) {
  arcade.paused = paused;
  btnPause?.setAttribute('aria-pressed', String(paused));
  if (btnPause) btnPause.title = paused ? 'Resume (Space)' : 'Pause (Space)';
}

function togglePause() {
  setPaused(!arcade.paused);
}

function toggleMute() {
  audio.unlock();
  const muted = audio.toggleMute();
  btnMute?.setAttribute('aria-pressed', String(muted));
  if (btnMute) btnMute.title = muted ? 'Unmute (M)' : 'Mute (M)';
}

function updateFullscreenButton() {
  const isFs = Boolean(document.fullscreenElement);
  btnFullscreen?.setAttribute('aria-pressed', String(isFs));
  if (btnFullscreen) btnFullscreen.title = isFs ? 'Exit Fullscreen (F)' : 'Fullscreen (F)';
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

const CATEGORIES = [
  { id: 'all', label: 'All Games' },
  { id: 'courses', label: 'Obstacle Courses' },
  { id: 'racing', label: 'Races & Stunts' },
  { id: 'battles', label: 'Battles & Sports' },
  { id: 'studios', label: 'Creative Studios' },
  { id: 'sandboxes', label: 'Sandboxes & Chaos' },
];

const FALLBACK_CATEGORY = {
  basketball: 'battles',
  'bead-boutique': 'studios',
  'bouncing-monsters': 'sandboxes',
  'boxing-arena': 'battles',
  builder: 'sandboxes',
  castle: 'battles',
  coaster: 'sandboxes',
  football: 'battles',
  knockout: 'sandboxes',
  'lava-parkour': 'courses',
  lego: 'battles',
  lions: 'sandboxes',
  moto: 'racing',
  nailsalon: 'studios',
  'ninja-course': 'courses',
  'quad-race': 'racing',
  race: 'racing',
  'sky-wipeout': 'courses',
  'water-bottle-studio': 'studios',
  'water-splash': 'courses',
};

function getGameCategory(meta) {
  return meta.category || FALLBACK_CATEGORY[meta.id] || 'sandboxes';
}

let activeCategory = 'all';
let activeCreator = 'all';

function getUniqueCreators() {
  const seen = new Set();
  for (const { meta } of GAMES) {
    for (const a of meta.authors || []) seen.add(a);
  }
  return Array.from(seen).sort();
}

function ensureFilterBar() {
  if (!gameGrid || !gameGrid.parentNode) return;
  let bar = document.getElementById('arcade-filter-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'arcade-filter-bar';
    bar.className = 'filter-bar';
    gameGrid.parentNode.insertBefore(bar, gameGrid);
  }
  bar.innerHTML = '';

  const catRow = document.createElement('div');
  catRow.className = 'filter-row';
  for (const cat of CATEGORIES) {
    const count =
      cat.id === 'all'
        ? GAMES.length
        : GAMES.filter((g) => getGameCategory(g.meta) === cat.id).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-pill';
    if (activeCategory === cat.id) btn.classList.add('is-active');
    btn.textContent = `${cat.label} (${count})`;
    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      buildHomeGrid();
    });
    catRow.appendChild(btn);
  }

  const creatorRow = document.createElement('div');
  creatorRow.className = 'filter-row filter-row-creators';
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'creator-pill';
  if (activeCreator === 'all') allBtn.classList.add('is-active');
  allBtn.textContent = 'Everyone';
  allBtn.addEventListener('click', () => {
    activeCreator = 'all';
    buildHomeGrid();
  });
  creatorRow.appendChild(allBtn);

  for (const creator of getUniqueCreators()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'creator-pill';
    if (activeCreator === creator) btn.classList.add('is-active');
    btn.textContent = creator;
    btn.addEventListener('click', () => {
      activeCreator = creator;
      buildHomeGrid();
    });
    creatorRow.appendChild(btn);
  }

  bar.append(catRow, creatorRow);
}

function buildHomeGrid() {
  if (!gameGrid) return;
  ensureFilterBar();
  gameGrid.innerHTML = '';

  const visible = GAMES.filter(({ meta }) => {
    const catOk = activeCategory === 'all' || getGameCategory(meta) === activeCategory;
    const creatorOk =
      activeCreator === 'all' ||
      (Array.isArray(meta.authors) && meta.authors.includes(activeCreator));
    return catOk && creatorOk;
  });

  if (visible.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'filter-empty';
    empty.textContent = 'No games match that filter yet — try picking Everyone or All Games!';
    gameGrid.appendChild(empty);
    return;
  }

  for (const { meta } of visible) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'game-tile';
    tile.setAttribute('role', 'listitem');
    tile.dataset.gameId = meta.id;
    tile.style.setProperty('--accent', meta.accent || '#38bdf8');

    const top = document.createElement('div');
    top.className = 'game-tile-top';

    const icon = document.createElement('span');
    icon.className = 'game-tile-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = meta.icon || '🎮';
    top.appendChild(icon);

    if (Array.isArray(meta.authors) && meta.authors.length > 0) {
      const authors = document.createElement('span');
      authors.className = 'game-tile-authors';
      authors.textContent = meta.authors.join(' & ');
      top.appendChild(authors);
    }

    const name = document.createElement('span');
    name.className = 'game-tile-name';
    name.textContent = meta.name;

    const blurb = document.createElement('span');
    blurb.className = 'game-tile-blurb';
    blurb.textContent = meta.blurb || '';

    tile.append(top, name, blurb);
    tile.addEventListener('click', () => {
      audio.unlock();
      launchGame(meta.id, true);
    });
    gameGrid.appendChild(tile);
  }
}

function handleResize() {
  sizeCanvas(arcade.activeCanvas, arcade.activeDrawCtx);
  if (arcade.activeInstance?.resize) {
    try {
      arcade.activeInstance.resize(arcade.width, arcade.height);
    } catch (err) {
      showCrash(arcade.activeGame, err);
    }
  }
}

const HOME_THEMES = [
  { id: 'navy', label: 'Night Navy', dot: '#0f172a', bg: 'radial-gradient(circle at 50% 25%, #16294f 0%, #091225 58%, #050a16 100%)', light: false },
  { id: 'lightpink', label: 'Light Pink', dot: '#fbcfe8', bg: 'linear-gradient(160deg, #fce7f3 0%, #fbcfe8 55%, #f9a8d4 100%)', light: true },
  { id: 'hotpink', label: 'Hot Pink', dot: '#ec4899', bg: 'linear-gradient(160deg, #f472b6 0%, #db2777 55%, #9d174d 100%)', light: false },
  { id: 'coral', label: 'Coral', dot: '#fb7185', bg: 'linear-gradient(160deg, #fda4af 0%, #fb7185 55%, #be123c 100%)', light: false },
  { id: 'peach', label: 'Peach', dot: '#fdba74', bg: 'linear-gradient(160deg, #ffedd5 0%, #fed7aa 55%, #fdba74 100%)', light: true },
  { id: 'sunny', label: 'Sunny', dot: '#facc15', bg: 'linear-gradient(160deg, #fef9c3 0%, #fde047 55%, #facc15 100%)', light: true },
  { id: 'mint', label: 'Mint', dot: '#34d399', bg: 'linear-gradient(160deg, #d1fae5 0%, #6ee7b7 55%, #10b981 100%)', light: true },
  { id: 'sky', label: 'Sky Blue', dot: '#38bdf8', bg: 'linear-gradient(160deg, #e0f2fe 0%, #7dd3fc 55%, #0284c7 100%)', light: true },
  { id: 'lavender', label: 'Lavender', dot: '#c084fc', bg: 'linear-gradient(160deg, #f3e8ff 0%, #d8b4fe 55%, #a855f7 100%)', light: true },
  { id: 'purple', label: 'Purple', dot: '#7e22ce', bg: 'linear-gradient(160deg, #9333ea 0%, #6b21a8 55%, #3b0764 100%)', light: false },
];

const HOME_FONTS = [
  { id: 'clean', label: 'Clean', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { id: 'cursive', label: 'Cursive', family: '"Brush Script MT", "Segoe Script", "Apple Chancery", "Snell Roundhand", cursive' },
  { id: 'fun', label: 'Playful', family: '"Marker Felt", "Comic Sans MS", "Chalkboard SE", fantasy' },
  { id: 'classic', label: 'Classic', family: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'Retro', family: 'ui-monospace, "SF Mono", Menlo, monospace' },
];

function setupHomeCustomizer() {
  const colorWrap = document.getElementById('home-colors');
  const fontWrap = document.getElementById('home-fonts');
  const titleEl = document.getElementById('home-title');
  if (!colorWrap || !fontWrap || !homeScreen) return;

  let activeTheme = 'navy';
  let activeFont = 'clean';
  try {
    activeTheme = localStorage.getItem('ckg_home_theme') || 'navy';
    activeFont = localStorage.getItem('ckg_home_font') || 'clean';
  } catch {
    // ignore storage errors
  }

  function applyTheme(id) {
    const theme = HOME_THEMES.find((t) => t.id === id) || HOME_THEMES[0];
    activeTheme = theme.id;
    homeScreen.style.background = theme.bg;
    homeScreen.classList.toggle('is-light', theme.light);
    try {
      localStorage.setItem('ckg_home_theme', theme.id);
    } catch {
      // ignore storage errors
    }
    colorWrap.querySelectorAll('.home-color-dot').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.themeId === theme.id);
    });
  }

  function applyFont(id) {
    const font = HOME_FONTS.find((f) => f.id === id) || HOME_FONTS[0];
    activeFont = font.id;
    if (titleEl) titleEl.style.fontFamily = font.family;
    try {
      localStorage.setItem('ckg_home_font', font.id);
    } catch {
      // ignore storage errors
    }
    fontWrap.querySelectorAll('.home-font-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.fontId === font.id);
    });
  }

  colorWrap.innerHTML = '';
  for (const t of HOME_THEMES) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'home-color-dot';
    dot.dataset.themeId = t.id;
    dot.title = t.label;
    dot.setAttribute('aria-label', `${t.label} background`);
    dot.style.background = t.dot;
    dot.addEventListener('click', () => applyTheme(t.id));
    colorWrap.appendChild(dot);
  }

  fontWrap.innerHTML = '';
  for (const f of HOME_FONTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'home-font-btn';
    btn.dataset.fontId = f.id;
    btn.textContent = f.label;
    btn.style.fontFamily = f.family;
    btn.addEventListener('click', () => applyFont(f.id));
    fontWrap.appendChild(btn);
  }

  applyTheme(activeTheme);
  applyFont(activeFont);
}

function init() {
  setupHomeCustomizer();
  buildHomeGrid();

  btnHome?.addEventListener('click', () => {
    audio.unlock();
    openHome(true);
  });
  btnPause?.addEventListener('click', () => {
    audio.unlock();
    togglePause();
  });
  btnReset?.addEventListener('click', () => {
    audio.unlock();
    resetActiveGame();
  });
  btnMute?.addEventListener('click', toggleMute);
  btnFullscreen?.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFullscreenButton);

  btnCrashHome?.addEventListener('click', () => openHome(true));
  btnCrashRetry?.addEventListener('click', () => {
    if (arcade.crashedId) launchGame(arcade.crashedId, false);
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const key = event.key.toLowerCase();
    if (event.code === 'Space') {
      if (!arcade.activeId) return;
      event.preventDefault();
      audio.unlock();
      togglePause();
    } else if (key === 'h') {
      audio.unlock();
      openHome(true);
    } else if (key === 'r') {
      if (!arcade.activeId) return;
      audio.unlock();
      resetActiveGame();
    } else if (key === 'm') {
      toggleMute();
    } else if (key === 'f') {
      toggleFullscreen();
    }
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    handleResize();
    resizeTimer = setTimeout(handleResize, 60);
  });

  window.addEventListener('popstate', () => {
    const g = new URLSearchParams(window.location.search).get('game');
    if (g && g !== 'home' && GAMES_BY_ID.has(g)) {
      launchGame(g, false);
    } else {
      openHome(false);
    }
  });

  const urlGame = new URLSearchParams(window.location.search).get('game');
  if (urlGame && urlGame !== 'home' && GAMES_BY_ID.has(urlGame)) {
    launchGame(urlGame, false);
  } else {
    openHome(false);
  }

  arcade.lastFrameTime = performance.now();
  function frame(now) {
    const rawDtMs = Math.min(50, Math.max(0, now - arcade.lastFrameTime));
    arcade.lastFrameTime = now;

    if (arcade.activeInstance) {
      if (!arcade.paused && typeof arcade.activeInstance.update === 'function') {
        arcade.accumulatorMs += rawDtMs;
        const fixedDtMs = CONFIG.physics.fixedDt;
        const fixedDtSec = fixedDtMs / 1000;
        let steps = 0;

        while (arcade.accumulatorMs >= fixedDtMs && steps < CONFIG.physics.maxSubSteps) {
          try {
            arcade.activeInstance.update(fixedDtSec);
          } catch (err) {
            showCrash(arcade.activeGame, err);
            break;
          }
          arcade.accumulatorMs -= fixedDtMs;
          steps++;
        }
      }

      if (arcade.activeInstance && typeof arcade.activeInstance.render === 'function' && arcade.activeDrawCtx) {
        try {
          arcade.activeDrawCtx.setTransform(arcade.dpr, 0, 0, arcade.dpr, 0, 0);
          arcade.activeInstance.render(arcade.activeDrawCtx);
        } catch (err) {
          showCrash(arcade.activeGame, err);
        }
      }
    }

    arcade.rafId = requestAnimationFrame(frame);
  }

  arcade.rafId = requestAnimationFrame(frame);
}

init();

window.__CHAMBERS_ARCADE__ = {
  games: GAMES.map((g) => g.meta),
  launchGame,
  openHome,
  resetActiveGame,
  get activeId() {
    return arcade.activeId;
  },
};
