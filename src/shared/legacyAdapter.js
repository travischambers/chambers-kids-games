import { createEffects, clearEffects, updateEffects } from './effects.js';

function computeBox(width, height) {
  const paddingTop = 42;
  const paddingRight = 24;
  const paddingBottom = 24;
  const paddingLeft = 24;
  const x = paddingLeft;
  const y = paddingTop;
  const boxW = Math.max(160, width - paddingLeft - paddingRight);
  const boxH = Math.max(140, height - paddingTop - paddingBottom);
  return {
    x,
    y,
    width: boxW,
    height: boxH,
    left: x,
    right: x + boxW,
    top: y,
    bottom: y + boxH,
    cx: x + boxW * 0.5,
    cy: y + boxH * 0.5,
  };
}

const GAME_KEYS = new Set([
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'w',
  'a',
  's',
  'd',
  'e',
  'q',
  'shift',
  'enter',
]);

/**
 * Mount adapter for canvas games that follow the create/reset/resize/setupInput/update/render pattern.
 * Gives each game its own isolated state, effects, and cleaned-up keyboard listeners.
 */
export function mountCanvasGame(ctx, opts) {
  const {
    id,
    createState,
    resetState,
    resizeState,
    setupInput,
    update,
    render,
    palette,
    passEffectsToUpdate = true,
  } = opts;

  let width = ctx.width;
  let height = ctx.height;
  let box = computeBox(width, height);
  const effects = createEffects();
  const gameState = createState(box);

  const adapterState = {
    mode: id,
    box,
    effects,
    [id]: gameState,
  };

function withAbortSignal(target, signal) {
  if (!target || !signal) return target;
  return new Proxy(target, {
    get(obj, prop) {
      if (prop === 'addEventListener') {
        return (type, listener, options) => {
          const opts =
            typeof options === 'boolean'
              ? { capture: options, signal }
              : options && typeof options === 'object'
                ? { ...options, signal: options.signal ?? signal }
                : { signal };
          return obj.addEventListener(type, listener, opts);
        };
      }
      const value = Reflect.get(obj, prop, obj);
      return typeof value === 'function' ? value.bind(obj) : value;
    },
  });
}

  if (setupInput) {
    setupInput(withAbortSignal(ctx.canvas, ctx.signal), adapterState, ctx.signal);
  }

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = event.key.toLowerCase();
      if (palette && key >= '0' && key <= '9') {
        const idx = key === '0' ? 9 : Number(key) - 1;
        if (idx >= 0 && idx < palette.length) {
          gameState.selected = idx;
        }
      }
      if (GAME_KEYS.has(key) && gameState.keys) {
        if (key.startsWith('arrow')) event.preventDefault();
        ctx.audio.unlock();
        gameState.keys.add(key);
      }
    },
    { signal: ctx.signal }
  );

  window.addEventListener(
    'keyup',
    (event) => {
      const key = event.key.toLowerCase();
      if (gameState.keys) {
        gameState.keys.delete(key);
      }
    },
    { signal: ctx.signal }
  );

  return {
    update(dt) {
      if (passEffectsToUpdate) {
        update(gameState, effects, dt);
      } else {
        update(gameState, dt);
      }
      updateEffects(effects, dt);
    },
    render(drawCtx) {
      render(drawCtx, width, height, box, gameState, effects);
    },
    resize(nextW, nextH) {
      width = nextW;
      height = nextH;
      box = computeBox(width, height);
      adapterState.box = box;
      if (resizeState) {
        resizeState(gameState, box);
      }
    },
    reset() {
      clearEffects(effects);
      if (resetState) {
        resetState(gameState, box);
      }
    },
    destroy() {
      adapterState.mode = null;
      if (gameState.keys) {
        gameState.keys.clear();
      }
    },
  };
}
