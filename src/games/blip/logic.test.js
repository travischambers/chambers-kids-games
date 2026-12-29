import assert from 'node:assert/strict';
import {
  STARTER_PACKS,
  validateCatalog,
  getMixSummary,
  getEligibleCategoryIds,
} from './catalog.js';
import {
  PREFS_KEY,
  createDefaultPreferences,
  loadPreferences,
  savePreferences,
  resetPreferences,
  sanitizePreferences,
} from './preferences.js';
import {
  createSeededRng,
  createSessionState,
  sessionReducer,
  deriveViewModel,
  validateRoster,
  makePlayerNumbers,
  calculateRoundScore,
  getLeaders,
} from './engine.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function playThroughPeek(state, rng) {
  let s = state;
  for (let seat = 0; seat < s.players.length; seat += 1) {
    assert.equal(s.phase, 'pass_peek');
    s = sessionReducer(s, { type: 'READY_FOR_PEEK', seatIndex: seat }, rng);
    assert.equal(s.phase, 'peek');
    const coveredVm = deriveViewModel(s);
    assert.equal(coveredVm.revealed, false);
    assert.equal('word' in coveredVm, false);
    // Cannot advance before peeking
    assert.equal(sessionReducer(s, { type: 'FINISH_PEEK', seatIndex: seat }, rng).phase, 'peek');
    s = sessionReducer(s, { type: 'SET_PEEK_REVEALED', seatIndex: seat, revealed: true }, rng);
    s = sessionReducer(s, { type: 'SET_PEEK_REVEALED', seatIndex: seat, revealed: false }, rng);
    s = sessionReducer(s, { type: 'FINISH_PEEK', seatIndex: seat }, rng);
  }
  return s;
}

console.log('Running Blip unit tests...\n');

test('Starter catalog validates with 12 packs, 60 categories, 240 pairs, 480 distinct labels', () => {
  const res = validateCatalog(STARTER_PACKS);
  assert.equal(res.ok, true, `Validation errors: ${res.errors.join('; ')}`);
  assert.deepEqual(res.stats, {
    packs: 12,
    categories: 60,
    pairs: 240,
    distinctLabels: 480,
  });
});

test('validateCatalog rejects duplicate IDs, empty packs/categories, blank words, identical & reversed duplicates', () => {
  const badDupId = [{ id: 'p', label: 'P', categories: [{ id: 'c1', label: 'C1', level: 'easy', pairs: [{ id: 'x', words: ['A', 'B'] }, { id: 'x', words: ['C', 'D'] }] }] }];
  assert.equal(validateCatalog(badDupId).ok, false);
  assert.equal(validateCatalog([{ id: 'p', label: 'P', categories: [] }]).ok, false);
  assert.equal(validateCatalog([{ id: 'p', label: 'P', categories: [{ id: 'c', label: 'C', level: 'easy', pairs: [] }] }]).ok, false);
  assert.equal(validateCatalog([{ id: 'p', label: 'P', categories: [{ id: 'c', label: 'C', level: 'easy', pairs: [{ id: 'x', words: ['  ', 'B'] }] }] }]).ok, false);
  assert.equal(validateCatalog([{ id: 'p', label: 'P', categories: [{ id: 'c', label: 'C', level: 'easy', pairs: [{ id: 'x', words: ['Dog', ' dog '] }] }] }]).ok, false);
  assert.equal(validateCatalog([{ id: 'p', label: 'P', categories: [{ id: 'c', label: 'C', level: 'easy', pairs: [{ id: 'x1', words: ['Dog', 'Cat'] }, { id: 'x2', words: ['cat', 'DOG'] }] }] }]).ok, false);
});

test('Roster validation enforces 3–12 players, trimming, no blanks, no case-insensitive duplicates', () => {
  assert.equal(validateRoster(['A', 'B']).ok, false);
  assert.equal(validateRoster(makePlayerNumbers(12)).ok, true);
  assert.equal(validateRoster(Array.from({ length: 13 }, (_, i) => `P${i + 1}`)).ok, false);
  assert.equal(validateRoster(['Maya', '  ', 'Leo']).ok, false);
  assert.equal(validateRoster(['Maya', 'maya', 'Leo']).ok, false);
  const ok = validateRoster(['  Maya ', 'Leo', 'Tessa', 'Owen']);
  assert.equal(ok.ok, true);
  assert.equal(ok.players[0].name, 'Maya');
});

test('Surprise me deals all 60 distinct categories before any repeat, and excludes last at cycle boundary', () => {
  const rng = createSeededRng(42);
  let s = createSessionState({ drawMode: 'surprise' });
  const seen = new Set();
  let lastCat = null;
  for (let i = 0; i < 60; i += 1) {
    s = sessionReducer(s, { type: i === 0 ? 'START_GAME' : 'ABANDON_ROUND' }, rng);
    const offeredId = s.offerCategoryIds[0];
    assert.equal(seen.has(offeredId), false);
    seen.add(offeredId);
    s = sessionReducer(s, { type: 'DEAL', categoryId: offeredId }, rng);
    lastCat = offeredId;
  }
  assert.equal(seen.size, 60);
  s = sessionReducer(s, { type: 'ABANDON_ROUND' }, rng);
  assert.notEqual(s.offerCategoryIds[0], lastCat);
});

test('Single category Frozen treats draws all 4 pairs before refilling, avoiding immediate repeat', () => {
  const rng = createSeededRng(7);
  let s = createSessionState({ selectedCategoryIds: ['food.frozen-treats'], drawMode: 'surprise' });
  const firstCycle = [];
  for (let i = 0; i < 4; i += 1) {
    s = sessionReducer(s, { type: i === 0 ? 'START_GAME' : 'ABANDON_ROUND' }, rng);
    s = sessionReducer(s, { type: 'DEAL' }, rng);
    firstCycle.push(s.deal.pairId);
  }
  assert.equal(new Set(firstCycle).size, 4);
  s = sessionReducer(s, { type: 'ABANDON_ROUND' }, rng);
  s = sessionReducer(s, { type: 'DEAL' }, rng);
  assert.notEqual(s.deal.pairId, firstCycle[3]);
});

test('Easy mode shows category to Blip; Hard mode hides category from Blip and shared screens', () => {
  const rng = createSeededRng(21);

  // Easy mode (default)
  let easy = createSessionState({ rawNames: ['Dad', 'Rocky', 'Ava', 'Stella', 'Caroline', 'Archie'], blipKnowsCategory: true });
  easy = sessionReducer(easy, { type: 'START_GAME' }, rng);
  easy = sessionReducer(easy, { type: 'DEAL' }, rng);
  let sawBlipEasy = 0;
  for (let seat = 0; seat < easy.players.length; seat += 1) {
    easy = sessionReducer(easy, { type: 'READY_FOR_PEEK', seatIndex: seat }, rng);
    easy = sessionReducer(easy, { type: 'SET_PEEK_REVEALED', seatIndex: seat, revealed: true }, rng);
    const vm = deriveViewModel(easy);
    if (vm.isBlip) {
      sawBlipEasy += 1;
      assert.ok(vm.categoryLabel);
      assert.equal('word' in vm, false);
      assert.equal('choices' in vm, false);
    } else {
      assert.equal(vm.word, easy.deal.secretWord);
      assert.ok(vm.categoryLabel);
    }
    easy = sessionReducer(easy, { type: 'SET_PEEK_REVEALED', seatIndex: seat, revealed: false }, rng);
    easy = sessionReducer(easy, { type: 'FINISH_PEEK', seatIndex: seat }, rng);
  }
  assert.equal(sawBlipEasy, 1);
  assert.ok(deriveViewModel(easy).categoryLabel);

  // Hard mode
  let hard = createSessionState({ rawNames: ['Dad', 'Rocky', 'Ava', 'Stella', 'Caroline', 'Archie'], blipKnowsCategory: false });
  hard = sessionReducer(hard, { type: 'START_GAME' }, rng);
  hard = sessionReducer(hard, { type: 'DEAL' }, rng);
  let sawBlipHard = 0;
  for (let seat = 0; seat < hard.players.length; seat += 1) {
    hard = sessionReducer(hard, { type: 'READY_FOR_PEEK', seatIndex: seat }, rng);
    const coveredVm = deriveViewModel(hard);
    assert.equal(coveredVm.categoryLabel, null);
    hard = sessionReducer(hard, { type: 'SET_PEEK_REVEALED', seatIndex: seat, revealed: true }, rng);
    const vm = deriveViewModel(hard);
    if (vm.isBlip) {
      sawBlipHard += 1;
      assert.equal(vm.categoryLabel, null);
      assert.equal('word' in vm, false);
    } else {
      assert.equal(vm.word, hard.deal.secretWord);
      assert.ok(vm.categoryLabel);
    }
    hard = sessionReducer(hard, { type: 'SET_PEEK_REVEALED', seatIndex: seat, revealed: false }, rng);
    hard = sessionReducer(hard, { type: 'FINISH_PEEK', seatIndex: seat }, rng);
  }
  assert.equal(sawBlipHard, 1);
  assert.equal(deriveViewModel(hard).categoryLabel, null);
});

test('Caught Blip gets one last-chance guess with hidden word until revealed', () => {
  const rng = createSeededRng(55);
  let s = createSessionState({ keepScore: true });
  s = sessionReducer(s, { type: 'START_GAME' }, rng);
  s = sessionReducer(s, { type: 'DEAL' }, rng);
  s = playThroughPeek(s, rng);
  s = sessionReducer(s, { type: 'CLUES_DONE' }, rng);
  s = sessionReducer(s, { type: 'SELECT_VOTE', target: s.deal.blipId }, rng);
  s = sessionReducer(s, { type: 'CONFIRM_VOTE' }, rng);
  assert.equal(s.phase, 'blip_guess');
  assert.equal(deriveViewModel(s).secretWord, null);

  s = sessionReducer(s, { type: 'REVEAL_GUESS_WORD' }, rng);
  assert.equal(deriveViewModel(s).secretWord, s.deal.secretWord);

  s = sessionReducer(s, { type: 'RESOLVE_BLIP_GUESS', correct: true }, rng);
  assert.equal(s.phase, 'recap');
  assert.equal(s.recap.blipGuessedRight, true);
  // Caught + right guess: everyone gets +1
  for (const p of s.players) {
    assert.equal(s.scores[p.id], 1);
  }
  // Double-resolve guard
  const before = { ...s.scores };
  s = sessionReducer(s, { type: 'RESOLVE_BLIP_GUESS', correct: false }, rng);
  assert.deepEqual(s.scores, before);
});

test('Escaped or tied vote skips guess and gives Blip +1, regulars 0', () => {
  const rng = createSeededRng(88);
  let s = createSessionState({ keepScore: true });
  s = sessionReducer(s, { type: 'START_GAME' }, rng);
  s = sessionReducer(s, { type: 'DEAL' }, rng);
  const blipId = s.deal.blipId;
  s = playThroughPeek(s, rng);
  s = sessionReducer(s, { type: 'CLUES_DONE' }, rng);
  s = sessionReducer(s, { type: 'SELECT_VOTE', target: 'TIE' }, rng);
  s = sessionReducer(s, { type: 'CONFIRM_VOTE' }, rng);
  assert.equal(s.phase, 'recap');
  for (const p of s.players) {
    assert.equal(s.scores[p.id], p.id === blipId ? 1 : 0);
  }
});

test('Scoring matrix & joint leaders', () => {
  const players = [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }, { id: 'p3', name: 'C' }];
  assert.deepEqual(calculateRoundScore({ voteOutcome: 'caught', blipGuessedRight: false, players, blipId: 'p1' }).deltas, { p1: 0, p2: 1, p3: 1 });
  assert.deepEqual(calculateRoundScore({ voteOutcome: 'caught', blipGuessedRight: true, players, blipId: 'p1' }).deltas, { p1: 1, p2: 1, p3: 1 });
  assert.deepEqual(calculateRoundScore({ voteOutcome: 'escaped', blipGuessedRight: false, players, blipId: 'p1' }).deltas, { p1: 1, p2: 0, p3: 0 });
  assert.deepEqual(calculateRoundScore({ voteOutcome: 'tie', blipGuessedRight: false, players, blipId: 'p1' }).deltas, { p1: 1, p2: 0, p3: 0 });
  assert.deepEqual(getLeaders(players, { p1: 2, p2: 2, p3: 1 }), { topScore: 2, leaderIds: ['p1', 'p2'] });
});

test('COVER_PRIVATE hides card without changing deal or seat', () => {
  const rng = createSeededRng(12);
  let s = createSessionState({ drawMode: 'surprise' });
  s = sessionReducer(s, { type: 'START_GAME' }, rng);
  s = sessionReducer(s, { type: 'DEAL' }, rng);
  const originalDeal = { ...s.deal };
  s = sessionReducer(s, { type: 'READY_FOR_PEEK', seatIndex: 0 }, rng);
  s = sessionReducer(s, { type: 'SET_PEEK_REVEALED', seatIndex: 0, revealed: true }, rng);
  s = sessionReducer(s, { type: 'COVER_PRIVATE' }, rng);
  assert.equal(s.phase, 'pass_peek');
  assert.equal(s.activeSeatIndex, 0);
  assert.deepEqual(s.deal, originalDeal);
});

test('Preferences v2 defaults to tap-to-reveal and Easy mode (blipKnowsCategory: true)', () => {
  const storage = createMemoryStorage();
  const validIds = ['animals.pets', 'food.frozen-treats'];
  const defs = createDefaultPreferences(validIds);
  assert.equal(defs.revealMode, 'tap');
  assert.equal(defs.blipKnowsCategory, true);

  storage.setItem(PREFS_KEY, '{corrupt');
  assert.deepEqual(loadPreferences(validIds, storage), defs);

  savePreferences({ selectedCategoryIds: ['animals.pets', 'gone'], blipKnowsCategory: false, revealMode: 'hold' }, validIds, storage);
  const loaded = loadPreferences(validIds, storage);
  assert.deepEqual(loaded.selectedCategoryIds, ['animals.pets']);
  assert.equal(loaded.blipKnowsCategory, false);
  assert.equal(loaded.revealMode, 'hold');

  assert.equal(sanitizePreferences({ drawMode: 'bad' }, validIds).drawMode, 'surprise');
  assert.deepEqual(resetPreferences(validIds, storage).selectedCategoryIds, validIds);
});

test('Easy only masks tricky categories without losing selections', () => {
  const mixed = ['animals.pets', 'animals.tiny', 'food.frozen-treats'];
  let s = createSessionState({ selectedCategoryIds: mixed, easyOnly: false });
  assert.equal(getMixSummary(STARTER_PACKS, s.mix.selectedCategoryIds, true).categories, 2);
  s = sessionReducer(s, { type: 'UPDATE_MIX', mix: { easyOnly: true } });
  assert.deepEqual(getEligibleCategoryIds(STARTER_PACKS, s.mix.selectedCategoryIds, true), [
    'animals.pets',
    'food.frozen-treats',
  ]);
  assert.equal(s.mix.selectedCategoryIds.includes('animals.tiny'), true);
});

test('SET_PLAYER_COUNT generates numbered players and clamps to 3–12', () => {
  let s = createSessionState();
  assert.equal(s.players.length, 4);
  s = sessionReducer(s, { type: 'SET_PLAYER_COUNT', count: 6 });
  assert.equal(s.players.length, 6);
  assert.equal(s.players[0].name, 'Player 1');
  assert.equal(s.players[5].name, 'Player 6');
  s = sessionReducer(s, { type: 'SET_PLAYER_COUNT', count: 2 });
  assert.equal(s.players.length, 3);
  s = sessionReducer(s, { type: 'SET_PLAYER_COUNT', count: 20 });
  assert.equal(s.players.length, 12);
});

console.log(`\n✅ All ${passed} Blip tests passed!`);
