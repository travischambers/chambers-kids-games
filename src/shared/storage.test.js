import assert from 'node:assert/strict';
import {
  createJsonStore,
  createMemoryStorage,
  readString,
  writeString,
} from './storage.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

test('createJsonStore round-trips values and applies sanitize', () => {
  const mem = createMemoryStorage();
  const store = createJsonStore('test.prefs', {
    defaultValue: () => ({ count: 1 }),
    sanitize: (raw) => ({ count: typeof raw?.count === 'number' ? raw.count : 1 }),
    storage: mem,
  });

  assert.deepEqual(store.load(), { count: 1 });
  assert.equal(store.save({ count: 7, extra: 'ignored' }), true);
  assert.deepEqual(store.load(), { count: 7 });

  assert.deepEqual(store.reset(), { count: 1 });
  assert.deepEqual(store.load(), { count: 1 });
});

test('createJsonStore survives corrupt JSON and throwing storage', () => {
  const corrupt = createMemoryStorage({ 'test.key': '{not-valid-json' });
  const store = createJsonStore('test.key', { defaultValue: () => ['fallback'] });
  assert.deepEqual(store.load(corrupt), ['fallback']);

  const broken = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('blocked'); },
  };
  assert.deepEqual(store.load(broken), ['fallback']);
  assert.equal(store.save(['x'], broken), false);
  assert.deepEqual(store.reset(broken), ['fallback']);
});

test('readString and writeString handle defaults and errors', () => {
  const mem = createMemoryStorage();
  assert.equal(readString('theme', 'navy', mem), 'navy');
  assert.equal(writeString('theme', 'mint', mem), true);
  assert.equal(readString('theme', 'navy', mem), 'mint');
});

console.log(`\n${passed} passed, 0 failed`);
