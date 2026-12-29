import assert from 'node:assert/strict';
import {
  buildCatalog,
  filterGames,
  getCategoryCounts,
  getGameCategory,
  getGameSurface,
  getUniqueCreators,
  resolveGameIdFromSearch,
} from './catalog.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

const SAMPLE_MODULES = {
  './games/zeta/index.js': {
    meta: { id: 'zeta', name: 'Zeta', category: 'racing', authors: ['Rocky'], order: 2 },
    mount: () => ({}),
  },
  './games/alpha/index.js': {
    meta: { id: 'alpha', name: 'Alpha', category: 'studios', surface: 'dom', authors: ['Ava', 'Stella'], order: 1 },
    mount: () => ({}),
  },
  './games/beta/index.js': {
    meta: { id: 'beta', name: 'Beta', category: 'studios', authors: ['Stella'], order: 2 },
    mount: () => ({}),
  },
  './games/broken/index.js': {
    meta: { id: 'broken' },
  },
};

test('buildCatalog sorts by order then name and skips invalid modules', () => {
  const invalid = [];
  const { games, byId } = buildCatalog(SAMPLE_MODULES, { onInvalid: (p) => invalid.push(p) });

  assert.deepEqual(invalid, ['./games/broken/index.js']);
  assert.deepEqual(
    games.map((g) => g.meta.id),
    ['alpha', 'beta', 'zeta']
  );
  assert.equal(byId.get('zeta').meta.name, 'Zeta');
});

test('getGameCategory and getGameSurface enforce safe defaults', () => {
  assert.equal(getGameCategory({ category: 'battles' }), 'battles');
  assert.equal(getGameCategory({ category: 'unknown' }), 'sandboxes');
  assert.equal(getGameCategory({}), 'sandboxes');

  assert.equal(getGameSurface({ surface: 'dom' }), 'dom');
  assert.equal(getGameSurface({ surface: 'canvas' }), 'canvas');
  assert.equal(getGameSurface({}), 'canvas');
});

test('getUniqueCreators and getCategoryCounts aggregate catalog metadata', () => {
  const { games } = buildCatalog(SAMPLE_MODULES);
  assert.deepEqual(getUniqueCreators(games), ['Ava', 'Rocky', 'Stella']);
  assert.deepEqual(getCategoryCounts(games), {
    all: 3,
    courses: 0,
    racing: 1,
    battles: 0,
    studios: 2,
    sandboxes: 0,
  });
});

test('filterGames combines category and creator filters', () => {
  const { games } = buildCatalog(SAMPLE_MODULES);
  assert.deepEqual(
    filterGames(games, { category: 'studios' }).map((g) => g.meta.id),
    ['alpha', 'beta']
  );
  assert.deepEqual(
    filterGames(games, { category: 'studios', creator: 'Ava' }).map((g) => g.meta.id),
    ['alpha']
  );
  assert.deepEqual(
    filterGames(games, { category: 'racing', creator: 'Ava' }),
    []
  );
});

test('resolveGameIdFromSearch handles valid IDs, home, and unknown IDs', () => {
  const { byId } = buildCatalog(SAMPLE_MODULES);
  assert.equal(resolveGameIdFromSearch('?game=alpha', byId), 'alpha');
  assert.equal(resolveGameIdFromSearch('?game=home', byId), null);
  assert.equal(resolveGameIdFromSearch('?game=missing', byId), null);
  assert.equal(resolveGameIdFromSearch('', byId), null);
});

console.log(`\n${passed} passed, 0 failed`);
