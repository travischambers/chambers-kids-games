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

function buildHomeGrid() {
  if (!gameGrid) return;
  gameGrid.innerHTML = '';

  for (const { meta } of GAMES) {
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

function init() {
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
