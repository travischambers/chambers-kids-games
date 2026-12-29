import assert from 'node:assert/strict';
import { mountCanvasGame } from './legacyAdapter.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

test('legacyAdapter injects ctx.signal into canvas listeners registered by setupInput', () => {
  const registered = [];
  const fakeCanvas = {
    addEventListener(type, listener, options) {
      registered.push({ type, listener, options });
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 800, height: 600 };
    },
  };

  const fakeWindowListeners = [];
  const prevWindow = globalThis.window;
  globalThis.window = {
    addEventListener(type, listener, options) {
      fakeWindowListeners.push({ type, listener, options });
    },
  };

  try {
    const abort = new AbortController();
    let receivedSignal = null;

    const instance = mountCanvasGame(
      {
        canvas: fakeCanvas,
        width: 800,
        height: 600,
        signal: abort.signal,
        audio: { unlock() {} },
      },
      {
        id: 'demo',
        createState: () => ({ keys: new Set() }),
        setupInput(canvas, _state, signal) {
          receivedSignal = signal;
          canvas.addEventListener('pointerdown', () => {});
          canvas.addEventListener('pointerup', () => {}, true);
          assert.equal(canvas.getBoundingClientRect().width, 800);
        },
        update() {},
        render() {},
      }
    );

    assert.equal(receivedSignal, abort.signal);
    assert.equal(registered.length, 2);
    assert.equal(registered[0].options.signal, abort.signal);
    assert.equal(registered[1].options.signal, abort.signal);
    assert.equal(registered[1].options.capture, true);
    assert.equal(fakeWindowListeners.length, 2);
    assert.equal(fakeWindowListeners[0].options.signal, abort.signal);

    instance.destroy();
  } finally {
    globalThis.window = prevWindow;
  }
});

console.log(`\n${passed} passed, 0 failed`);
