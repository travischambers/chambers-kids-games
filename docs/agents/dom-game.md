# DOM-Based Game Reference

Reference for non-canvas games (party games, utilities, UI studios) under `src/games/<slug>/`.

## Mount Pattern

Set `surface: 'dom'` in `meta` so the Arcade mounts your DOM root directly without creating a canvas or running a 60fps animation loop:

```js
export const meta = {
  id: 'my-game',        // must match folder <slug>
  name: 'My Game',
  icon: '🎯',
  blurb: 'One-sentence description.',
  accent: '#38bdf8',
  authors: ['Family'],  // first names only
  category: 'battles',  // courses | racing | battles | studios | sandboxes
  surface: 'dom',       // skips canvas creation and idle rAF loop
  order: 24,
};

export function mount(ctx) {
  const root = document.createElement('div');
  root.className = 'mg-root';
  ctx.container.appendChild(root);

  // Attach window/document listeners with { signal: ctx.signal }
  return {
    reset() { /* reset game state */ },
    destroy() {
      root.remove();
    },
  };
}
```

## Layout & Arcade HUD Clearance

- The shared Arcade top-right HUD pill sits at `top: 6px; right: 16px` (`z-index: 30`).
- Give your root container `position: absolute; inset: 0; z-index: 2; padding-top: max(46px, env(safe-area-inset-top));` so content never collides with the HUD or mobile notches.
- Routing uses `/?game=<slug>` (auto-discovered via `import.meta.glob` in `src/main.js`).

## Unit Tests

- Place pure game logic tests in `src/games/<slug>/logic.test.js`.
- Use `node:assert/strict` (not `node:test`) so suites run on Node 16+.
- `npm test` and `npm run verify` auto-discover and run every `src/**/*.test.{js,mjs}`.
