import assert from 'node:assert/strict';
import {
  MIN_SIDES,
  MAX_SIDES,
  MAX_HISTORY,
  QUICK_ROLLS,
  createDefaultConfig,
  validateConfig,
  formatFormula,
  executeRoll,
  pushHistory,
  summarizeFaces,
  loadFavorites,
  saveFavorites,
} from './logic.js';

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

function sequenceDrawer(seq) {
  let i = 0;
  return () => {
    const val = seq[i];
    i += 1;
    return val;
  };
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
  };
}

test('Default config is 1d6, sum, modifier 0 and quick rolls clear scoring/modifier', () => {
  const def = createDefaultConfig();
  assert.deepEqual(def, { groups: [{ count: 1, sides: 6 }], scoring: 'sum', modifier: 0 });
  assert.equal(formatFormula(def), '1d6');
  assert.equal(QUICK_ROLLS.length, 4);
  for (const q of QUICK_ROLLS) {
    assert.equal(q.config.modifier, 0);
  }
  const q2d20 = QUICK_ROLLS.find((q) => q.id === '2d20-high');
  assert.equal(q2d20.config.scoring, 'highest');
  assert.equal(q2d20.ariaLabel, 'Roll two d20s and keep the higher result.');
});

test('All 17 side counts (4..20) work at both endpoints (1 and sides)', () => {
  for (let sides = MIN_SIDES; sides <= MAX_SIDES; sides += 1) {
    const cfg = { groups: [{ count: 1, sides }], scoring: 'sum', modifier: 0 };
    const low = executeRoll(cfg, () => 1);
    const high = executeRoll(cfg, () => sides);
    assert.equal(low.total, 1, `d${sides} min failed`);
    assert.equal(high.total, sides, `d${sides} max failed`);
    assert.equal(low.faces[0].sides, sides);
    assert.equal(high.faces[0].sides, sides);
  }
});

test('Accepts 1 die and 100 dice, rejects 101 across multiple groups', () => {
  assert.equal(validateConfig({ groups: [{ count: 1, sides: 6 }], scoring: 'sum', modifier: 0 }).ok, true);
  assert.equal(validateConfig({ groups: [{ count: 60, sides: 6 }, { count: 40, sides: 8 }], scoring: 'sum', modifier: 0 }).ok, true);
  const over = validateConfig({ groups: [{ count: 60, sides: 6 }, { count: 41, sides: 8 }], scoring: 'sum', modifier: 0 });
  assert.equal(over.ok, false);
  assert.match(over.errors[0], /100/);
});

test('Rejects zero, decimals, empty fields, and out-of-range sides/modifiers', () => {
  assert.equal(validateConfig({ groups: [{ count: 0, sides: 6 }], scoring: 'sum', modifier: 0 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: 1.5, sides: 6 }], scoring: 'sum', modifier: 0 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: '', sides: 6 }], scoring: 'sum', modifier: 0 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: 1, sides: 3 }], scoring: 'sum', modifier: 0 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: 1, sides: 21 }], scoring: 'sum', modifier: 0 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: 1, sides: 7.2 }], scoring: 'sum', modifier: 0 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: 1, sides: 6 }], scoring: 'sum', modifier: 1000 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: 1, sides: 6 }], scoring: 'sum', modifier: -1000 }).ok, false);
  assert.equal(validateConfig({ groups: [{ count: 1, sides: 6 }], scoring: 'sum', modifier: '' }).ok, false);
});

test('Worked example 1: 2d6 -> 4, 5 = 9', () => {
  const r = executeRoll({ groups: [{ count: 2, sides: 6 }], scoring: 'sum', modifier: 0 }, sequenceDrawer([4, 5]));
  assert.equal(r.total, 9);
  assert.deepEqual(r.faces.map((f) => f.value), [4, 5]);
  assert.equal(r.calculation, '4 + 5 = 9');
});

test('Worked example 2: 2d6 + 1d8 + 3 -> 4, 5 and 7 = 19', () => {
  const r = executeRoll(
    { groups: [{ count: 2, sides: 6 }, { count: 1, sides: 8 }], scoring: 'sum', modifier: 3 },
    sequenceDrawer([4, 5, 7])
  );
  assert.equal(r.formula, '2d6 + 1d8 + 3');
  assert.equal(r.total, 19);
  assert.equal(r.calculation, '4 + 5 + 7 + 3 = 19');
});

test('Worked example 3: Highest of 3d6 -> 2, 5, 5 = 5 with first 5 kept', () => {
  const r = executeRoll(
    { groups: [{ count: 3, sides: 6 }], scoring: 'highest', modifier: 0 },
    sequenceDrawer([2, 5, 5])
  );
  assert.equal(r.formula, 'Highest of 3d6');
  assert.equal(r.total, 5);
  assert.deepEqual(r.keptIndices, [1]);
});

test('Worked example 4: Lowest of 2d20 - 2 -> 17, 1 = -1', () => {
  const r = executeRoll(
    { groups: [{ count: 2, sides: 20 }], scoring: 'lowest', modifier: -2 },
    sequenceDrawer([17, 1])
  );
  assert.equal(r.formula, 'Lowest of 2d20 − 2');
  assert.equal(r.total, -1);
  assert.deepEqual(r.keptIndices, [1]);
  assert.equal(r.calculation, '1 − 2 = −1'.replace('−', '−'));
});

test('Duplicate groups combine in formula without mutating groups; zero & negative totals work', () => {
  const cfg = { groups: [{ count: 1, sides: 6 }, { count: 2, sides: 6 }], scoring: 'sum', modifier: -3 };
  assert.equal(formatFormula(cfg), '3d6 − 3');
  assert.equal(cfg.groups.length, 2);

  const zero = executeRoll(cfg, sequenceDrawer([1, 1, 1]));
  assert.equal(zero.total, 0);

  const neg = executeRoll({ groups: [{ count: 1, sides: 6 }], scoring: 'sum', modifier: -10 }, sequenceDrawer([2]));
  assert.equal(neg.total, -8);
});

test('History caps at 20 newest-first and results are frozen/immutable', () => {
  let hist = [];
  for (let i = 1; i <= 21; i += 1) {
    const snap = executeRoll({ groups: [{ count: 1, sides: 20 }], scoring: 'sum', modifier: i }, () => 1);
    assert.equal(Object.isFrozen(snap), true);
    assert.equal(Object.isFrozen(snap.faces), true);
    hist = pushHistory(hist, snap);
  }
  assert.equal(hist.length, MAX_HISTORY);
  assert.equal(hist[0].modifier, 21);
  assert.equal(hist[19].modifier, 2);
});

test('Large pool summary groups counts by die size and face value', () => {
  const r = executeRoll({ groups: [{ count: 20, sides: 6 }], scoring: 'sum', modifier: 0 }, () => 6);
  const sum = summarizeFaces(r.faces);
  assert.equal(sum.length, 1);
  assert.deepEqual(sum[0], { sides: 6, entries: [{ value: 6, count: 20 }] });
});

test('Favorites survive valid save/load and tolerate corrupt or unavailable storage', () => {
  const mem = createMemoryStorage();
  const saved = [{ id: 'f1', name: 'Attack', config: { groups: [{ count: 2, sides: 6 }, { count: 1, sides: 8 }], scoring: 'sum', modifier: 2 } }];
  assert.equal(saveFavorites(saved, mem), true);
  assert.deepEqual(loadFavorites(mem), saved);

  const corrupt = createMemoryStorage({ ckg_dice_roller_favorites_v1: '{bad json' });
  assert.deepEqual(loadFavorites(corrupt), []);

  const broken = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('denied'); },
  };
  assert.deepEqual(loadFavorites(broken), []);
  assert.equal(saveFavorites(saved, broken), false);
});

let passed = 0;
let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`PASS ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`FAIL ${name}`);
    console.error(err);
    failed += 1;
  }
}
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
