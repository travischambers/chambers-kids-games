/**
 * Pure game engine & session reducer for Blip.
 * Simplified party flow:
 *   - Regular players see the secret word (e.g. OCTOPUS).
 *   - The Blip sees only "BLIP" (plus category in Easy mode, or nothing in Hard mode).
 *   - Everyone gives a one-word clue aloud, then votes on who the Blip is.
 *   - If caught, the Blip gets one chance to guess the secret word aloud.
 */

import { buildCatalogIndex, getEligibleCategoryIds, STARTER_PACKS } from './catalog.js';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
export const DEFAULT_PLAYER_COUNT = 4;

export const DEFAULT_NAMES = makePlayerNumbers(DEFAULT_PLAYER_COUNT);

export function createSeededRng(seed = 1) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, max) {
  if (max <= 1) return 0;
  return Math.floor(rng() * max);
}

function shuffleCopy(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function validateRoster(rawNames) {
  const errors = [];
  if (!Array.isArray(rawNames)) {
    return { ok: false, errors: ['Enter 3 to 12 player names.'], players: [], fieldErrors: {} };
  }
  if (rawNames.length < MIN_PLAYERS) {
    errors.push(`Add at least ${MIN_PLAYERS} players to play.`);
  }
  if (rawNames.length > MAX_PLAYERS) {
    errors.push(`You can have up to ${MAX_PLAYERS} players.`);
  }

  const trimmed = rawNames.map((n) => String(n ?? '').trim());
  const seen = new Map();
  const fieldErrors = {};

  trimmed.forEach((name, idx) => {
    if (!name) {
      fieldErrors[idx] = 'Enter a name';
      return;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) {
      fieldErrors[idx] = 'Name already used';
      if (!fieldErrors[seen.get(key)]) {
        fieldErrors[seen.get(key)] = 'Name already used';
      }
    } else {
      seen.set(key, idx);
    }
  });

  if (Object.keys(fieldErrors).length > 0) {
    errors.push('Fix blank or duplicate player names.');
  }

  const players = trimmed.map((name, idx) => ({ id: `p${idx + 1}`, name }));
  return {
    ok: errors.length === 0,
    errors,
    fieldErrors,
    players,
  };
}

export function makePlayerNumbers(count) {
  const clamped = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, count));
  return Array.from({ length: clamped }, (_, i) => `Player ${i + 1}`);
}

/**
 * Compute round points delta:
 *   Caught + Wrong guess:  regulars +1, Blip 0
 *   Caught + Right guess:  regulars +1, Blip +1
 *   Escaped or tied:       regulars  0, Blip +1
 */
export function calculateRoundScore({ voteOutcome, blipGuessedRight, players, blipId }) {
  const caught = voteOutcome === 'caught';
  const regularDelta = caught ? 1 : 0;
  let blipDelta = 0;
  if (!caught) blipDelta += 1;
  else if (blipGuessedRight) blipDelta += 1;

  const deltas = {};
  for (const p of players) {
    deltas[p.id] = p.id === blipId ? blipDelta : regularDelta;
  }
  return { deltas, regularDelta, blipDelta, caught };
}

export function getLeaders(players, scores) {
  if (!players.length) return { topScore: 0, leaderIds: [] };
  let topScore = -Infinity;
  for (const p of players) {
    const s = scores[p.id] ?? 0;
    if (s > topScore) topScore = s;
  }
  const leaderIds = players.filter((p) => (scores[p.id] ?? 0) === topScore).map((p) => p.id);
  return { topScore, leaderIds };
}

function emptyScores(players) {
  const map = {};
  for (const p of players) {
    map[p.id] = 0;
  }
  return map;
}

export function createSessionState({
  packs = STARTER_PACKS,
  selectedCategoryIds = null,
  easyOnly = false,
  drawMode = 'surprise',
  keepScore = false,
  revealMode = 'tap',
  blipKnowsCategory = true,
  rawNames = DEFAULT_NAMES,
} = {}) {
  const catalog = buildCatalogIndex(packs);
  const selected = selectedCategoryIds ? [...selectedCategoryIds] : [...catalog.allCategoryIds];
  const initialPlayers = rawNames.map((n, i) => ({ id: `p${i + 1}`, name: String(n).trim() }));

  return {
    phase: 'setup', // setup | category | pass_peek | peek | clues | vote | blip_guess | recap
    catalog,
    mix: {
      selectedCategoryIds: selected,
      easyOnly,
      drawMode,
      keepScore,
      revealMode,
      blipKnowsCategory,
    },
    rawNames: [...rawNames],
    players: initialPlayers,
    scores: emptyScores(initialPlayers),
    roundCounter: 0,
    lastResolvedRoundId: null,
    playedCategoryIds: [],
    lastCategoryId: null,
    pairBags: {},
    lastPairByCategory: {},
    lastStarterId: null,
    offerCategoryIds: [],
    selectedOfferId: null,
    offerAutoSelected: false,
    deal: null,
    activeSeatIndex: 0,
    hasPeekedCurrent: false,
    revealedCurrent: false,
    selectedVoteTarget: null, // null | playerId | 'TIE'
    pendingVoteOutcome: null, // 'caught' | null (used during blip_guess)
    guessWordRevealed: false,
    recap: null,
  };
}

function prepareAutomaticPool(state, eligibleIds) {
  if (eligibleIds.length === 0) {
    return { pool: [], playedCategoryIds: [...state.playedCategoryIds], resetOccurred: false };
  }

  const eligibleSet = new Set(eligibleIds);
  const playedSet = new Set(state.playedCategoryIds);
  let remaining = eligibleIds.filter((id) => !playedSet.has(id));
  let nextPlayed = [...state.playedCategoryIds];
  let resetOccurred = false;

  if (remaining.length === 0) {
    nextPlayed = nextPlayed.filter((id) => !eligibleSet.has(id));
    remaining = [...eligibleIds];
    resetOccurred = true;
    if (remaining.length > 1 && state.lastCategoryId) {
      remaining = remaining.filter((id) => id !== state.lastCategoryId);
    }
  }

  return { pool: remaining, playedCategoryIds: nextPlayed, resetOccurred };
}

function sampleWithoutReplacement(pool, maxCount, rng) {
  const count = Math.min(pool.length, maxCount);
  const copy = [...pool];
  const picked = [];
  for (let i = 0; i < count; i += 1) {
    const idx = randInt(rng, copy.length);
    picked.push(copy[idx]);
    copy.splice(idx, 1);
  }
  return picked;
}

export function buildCategoryOffer(state, rng = Math.random) {
  const eligibleIds = getEligibleCategoryIds(
    state.catalog.packs,
    state.mix.selectedCategoryIds,
    state.mix.easyOnly
  );
  if (eligibleIds.length === 0) {
    return {
      ...state,
      offerCategoryIds: [],
      selectedOfferId: null,
      offerAutoSelected: false,
    };
  }

  if (state.mix.drawMode === 'choose') {
    return {
      ...state,
      phase: 'category',
      offerCategoryIds: eligibleIds,
      selectedOfferId: null,
      offerAutoSelected: false,
    };
  }

  const { pool, playedCategoryIds } = prepareAutomaticPool(state, eligibleIds);
  const wantCount = state.mix.drawMode === 'pick3' ? 3 : 1;
  const offered = sampleWithoutReplacement(pool, wantCount, rng);
  const autoSingle = offered.length === 1;

  return {
    ...state,
    phase: 'category',
    playedCategoryIds,
    offerCategoryIds: offered,
    selectedOfferId: autoSingle ? offered[0] : null,
    offerAutoSelected: autoSingle,
  };
}

function drawPairForCategory(state, category, rng) {
  const allPairIds = category.pairs.map((p) => p.id);
  const validSet = new Set(allPairIds);
  const existingBag = (state.pairBags[category.id] || []).filter((id) => validSet.has(id));
  const lastPairId = state.lastPairByCategory[category.id] || null;

  let bag = existingBag;
  if (bag.length === 0) {
    bag = shuffleCopy(allPairIds, rng);
    if (bag.length > 1 && lastPairId && bag[0] === lastPairId) {
      const swapIdx = 1 + randInt(rng, bag.length - 1);
      [bag[0], bag[swapIdx]] = [bag[swapIdx], bag[0]];
    }
  }

  const [drawnPairId, ...restBag] = bag;
  const pairObj = category.pairs.find((p) => p.id === drawnPairId);

  return {
    pair: pairObj,
    nextPairBags: {
      ...state.pairBags,
      [category.id]: restBag,
    },
    nextLastPairByCategory: {
      ...state.lastPairByCategory,
      [category.id]: drawnPairId,
    },
  };
}

function commitDeal(state, categoryId, rng) {
  const category = state.catalog.categoriesById.get(categoryId);
  if (!category) return state;

  const { pair, nextPairBags, nextLastPairByCategory } = drawPairForCategory(state, category, rng);

  // Flip a fair coin to choose the secret word from the pair
  const rawTruthIdx = rng() < 0.5 ? 0 : 1;
  const secretWord = pair.words[rawTruthIdx];

  // Blip is chosen uniformly from all players, independently each round
  const blipIdx = randInt(rng, state.players.length);
  const blipId = state.players[blipIdx].id;

  // First clue giver is chosen independently, excluding the previous starter if possible
  let starterPool = state.players;
  if (state.players.length > 1 && state.lastStarterId) {
    starterPool = state.players.filter((p) => p.id !== state.lastStarterId);
  }
  const starterId = starterPool[randInt(rng, starterPool.length)].id;

  const nextRoundId = state.roundCounter + 1;
  const playedSet = new Set(state.playedCategoryIds);
  playedSet.add(categoryId);

  return {
    ...state,
    phase: 'pass_peek',
    roundCounter: nextRoundId,
    playedCategoryIds: Array.from(playedSet),
    lastCategoryId: categoryId,
    pairBags: nextPairBags,
    lastPairByCategory: nextLastPairByCategory,
    lastStarterId: starterId,
    deal: {
      roundId: nextRoundId,
      categoryId,
      pairId: pair.id,
      secretWord,
      blipId,
      starterId,
    },
    activeSeatIndex: 0,
    hasPeekedCurrent: false,
    revealedCurrent: false,
    selectedVoteTarget: null,
    pendingVoteOutcome: null,
    guessWordRevealed: false,
    recap: null,
  };
}

function finalizeRound(state, { voteOutcome, blipGuessedRight, votedTargetId }) {
  if (!state.deal) return state;
  if (state.lastResolvedRoundId === state.deal.roundId) return state;

  const scoreInfo = calculateRoundScore({
    voteOutcome,
    blipGuessedRight: Boolean(blipGuessedRight),
    players: state.players,
    blipId: state.deal.blipId,
  });

  const nextScores = { ...state.scores };
  for (const p of state.players) {
    nextScores[p.id] = (nextScores[p.id] ?? 0) + (scoreInfo.deltas[p.id] ?? 0);
  }

  const blipPlayer = state.players.find((p) => p.id === state.deal.blipId);
  const category = state.catalog.categoriesById.get(state.deal.categoryId);

  return {
    ...state,
    phase: 'recap',
    scores: nextScores,
    lastResolvedRoundId: state.deal.roundId,
    pendingVoteOutcome: null,
    guessWordRevealed: false,
    recap: {
      roundId: state.deal.roundId,
      categoryLabel: category ? category.label : '',
      blipId: state.deal.blipId,
      blipName: blipPlayer ? blipPlayer.name : '',
      truthWord: state.deal.secretWord,
      voteOutcome,
      votedTargetId,
      blipGuessedRight: voteOutcome === 'caught' ? Boolean(blipGuessedRight) : null,
      deltas: scoreInfo.deltas,
      regularDelta: scoreInfo.regularDelta,
      blipDelta: scoreInfo.blipDelta,
    },
  };
}

export function sessionReducer(state, action, rng = Math.random) {
  if (!action || !action.type) return state;

  switch (action.type) {
    case 'UPDATE_MIX': {
      if (state.phase !== 'setup' && state.phase !== 'category' && state.phase !== 'recap') {
        return state;
      }
      return {
        ...state,
        mix: {
          ...state.mix,
          ...action.mix,
        },
      };
    }

    case 'UPDATE_NAMES': {
      if (state.phase !== 'setup') return state;
      return {
        ...state,
        rawNames: [...action.rawNames],
      };
    }

    case 'SET_PLAYER_COUNT': {
      if (state.phase !== 'setup') return state;
      const nextNames = makePlayerNumbers(Number(action.count) || DEFAULT_PLAYER_COUNT);
      const nextPlayers = nextNames.map((name, i) => ({ id: `p${i + 1}`, name }));
      return {
        ...state,
        rawNames: nextNames,
        players: nextPlayers,
        scores: emptyScores(nextPlayers),
      };
    }

    case 'START_GAME': {
      if (state.phase !== 'setup' && state.phase !== 'recap') return state;
      const rosterCheck = validateRoster(state.rawNames);
      if (!rosterCheck.ok) return state;
      const eligible = getEligibleCategoryIds(
        state.catalog.packs,
        state.mix.selectedCategoryIds,
        state.mix.easyOnly
      );
      if (eligible.length === 0) return state;

      const nextPlayers = rosterCheck.players;
      const nextScores = state.phase === 'setup' ? emptyScores(nextPlayers) : state.scores;

      const base = {
        ...state,
        players: nextPlayers,
        scores: nextScores,
        deal: null,
        recap: null,
        activeSeatIndex: 0,
        hasPeekedCurrent: false,
        revealedCurrent: false,
        selectedVoteTarget: null,
        pendingVoteOutcome: null,
        guessWordRevealed: false,
      };
      return buildCategoryOffer(base, rng);
    }

    case 'CHANGE_MIX': {
      if (state.phase !== 'category' && state.phase !== 'recap' && state.phase !== 'setup') {
        return state;
      }
      return {
        ...state,
        phase: 'setup',
        deal: null,
        offerCategoryIds: [],
        selectedOfferId: null,
        offerAutoSelected: false,
        revealedCurrent: false,
        hasPeekedCurrent: false,
      };
    }

    case 'RESET_SESSION': {
      const rosterCheck = validateRoster(action.rawNames ?? state.rawNames);
      const players = rosterCheck.ok ? rosterCheck.players : state.players;
      return {
        ...state,
        phase: 'setup',
        rawNames: action.rawNames ? [...action.rawNames] : state.rawNames,
        players,
        scores: emptyScores(players),
        lastResolvedRoundId: null,
        playedCategoryIds: [],
        lastCategoryId: null,
        pairBags: {},
        lastPairByCategory: {},
        lastStarterId: null,
        offerCategoryIds: [],
        selectedOfferId: null,
        offerAutoSelected: false,
        deal: null,
        activeSeatIndex: 0,
        hasPeekedCurrent: false,
        revealedCurrent: false,
        selectedVoteTarget: null,
        pendingVoteOutcome: null,
        guessWordRevealed: false,
        recap: null,
      };
    }

    case 'SELECT_OFFER': {
      if (state.phase !== 'category') return state;
      if (!state.offerCategoryIds.includes(action.categoryId)) return state;
      return {
        ...state,
        selectedOfferId: action.categoryId,
      };
    }

    case 'PICK_FOR_US': {
      if (state.phase !== 'category') return state;
      if (state.offerCategoryIds.length === 0) return state;
      const idx = randInt(rng, state.offerCategoryIds.length);
      return {
        ...state,
        selectedOfferId: state.offerCategoryIds[idx],
      };
    }

    case 'DEAL': {
      if (state.phase !== 'category') return state;
      const targetId = action.categoryId || state.selectedOfferId;
      if (!targetId) return state;
      const eligible = getEligibleCategoryIds(
        state.catalog.packs,
        state.mix.selectedCategoryIds,
        state.mix.easyOnly
      );
      if (!eligible.includes(targetId)) return state;
      return commitDeal(state, targetId, rng);
    }

    case 'READY_FOR_PEEK': {
      if (state.phase !== 'pass_peek') return state;
      if (action.seatIndex !== undefined && action.seatIndex !== state.activeSeatIndex) return state;
      return {
        ...state,
        phase: 'peek',
        hasPeekedCurrent: false,
        revealedCurrent: false,
      };
    }

    case 'SET_PEEK_REVEALED': {
      if (state.phase !== 'peek') return state;
      if (action.seatIndex !== undefined && action.seatIndex !== state.activeSeatIndex) return state;
      const revealed = Boolean(action.revealed);
      return {
        ...state,
        revealedCurrent: revealed,
        hasPeekedCurrent: state.hasPeekedCurrent || revealed,
      };
    }

    case 'FINISH_PEEK': {
      if (state.phase !== 'peek') return state;
      if (action.seatIndex !== undefined && action.seatIndex !== state.activeSeatIndex) return state;
      if (!state.hasPeekedCurrent) return state;
      const nextSeat = state.activeSeatIndex + 1;
      if (nextSeat < state.players.length) {
        return {
          ...state,
          phase: 'pass_peek',
          activeSeatIndex: nextSeat,
          hasPeekedCurrent: false,
          revealedCurrent: false,
        };
      }
      return {
        ...state,
        phase: 'clues',
        activeSeatIndex: 0,
        hasPeekedCurrent: false,
        revealedCurrent: false,
      };
    }

    case 'CLUES_DONE': {
      if (state.phase !== 'clues') return state;
      return {
        ...state,
        phase: 'vote',
        selectedVoteTarget: null,
      };
    }

    case 'SELECT_VOTE': {
      if (state.phase !== 'vote') return state;
      const target = action.target;
      if (target !== 'TIE' && !state.players.some((p) => p.id === target)) return state;
      return {
        ...state,
        selectedVoteTarget: target,
      };
    }

    case 'CONFIRM_VOTE': {
      if (state.phase !== 'vote') return state;
      if (!state.deal) return state;
      if (state.lastResolvedRoundId === state.deal.roundId) return state;
      if (!state.selectedVoteTarget) return state;

      const target = state.selectedVoteTarget;
      let voteOutcome = 'escaped';
      if (target === 'TIE') voteOutcome = 'tie';
      else if (target === state.deal.blipId) voteOutcome = 'caught';

      // If the Blip was caught, give them one chance to guess the secret word
      if (voteOutcome === 'caught') {
        return {
          ...state,
          phase: 'blip_guess',
          pendingVoteOutcome: 'caught',
          guessWordRevealed: false,
        };
      }

      // If escaped or tied, resolve immediately (+1 Blip, 0 regulars)
      return finalizeRound(state, {
        voteOutcome,
        blipGuessedRight: false,
        votedTargetId: target,
      });
    }

    case 'REVEAL_GUESS_WORD': {
      if (state.phase !== 'blip_guess') return state;
      return {
        ...state,
        guessWordRevealed: true,
      };
    }

    case 'RESOLVE_BLIP_GUESS': {
      if (state.phase !== 'blip_guess') return state;
      if (!state.deal) return state;
      return finalizeRound(state, {
        voteOutcome: 'caught',
        blipGuessedRight: Boolean(action.correct),
        votedTargetId: state.selectedVoteTarget,
      });
    }

    case 'COVER_PRIVATE': {
      if (state.phase === 'peek') {
        return {
          ...state,
          phase: 'pass_peek',
          revealedCurrent: false,
          hasPeekedCurrent: false,
        };
      }
      return state;
    }

    case 'ABANDON_ROUND': {
      if (state.phase === 'setup') return state;
      return buildCategoryOffer(
        {
          ...state,
          deal: null,
          recap: null,
          activeSeatIndex: 0,
          hasPeekedCurrent: false,
          revealedCurrent: false,
          selectedVoteTarget: null,
          pendingVoteOutcome: null,
          guessWordRevealed: false,
        },
        rng
      );
    }

    case 'NEXT_ROUND': {
      if (state.phase !== 'recap') return state;
      return buildCategoryOffer(
        {
          ...state,
          deal: null,
          recap: null,
          activeSeatIndex: 0,
          hasPeekedCurrent: false,
          revealedCurrent: false,
          selectedVoteTarget: null,
          pendingVoteOutcome: null,
          guessWordRevealed: false,
        },
        rng
      );
    }

    default:
      return state;
  }
}

export function deriveViewModel(state) {
  const player = state.players[state.activeSeatIndex] || null;
  const totalSeats = state.players.length;
  const seatNumber = state.activeSeatIndex + 1;
  const knowsCategory = Boolean(state.mix.blipKnowsCategory);

  if (state.phase === 'setup') {
    return { phase: 'setup' };
  }

  if (state.phase === 'category') {
    return {
      phase: 'category',
      drawMode: state.mix.drawMode,
      offerCategoryIds: state.offerCategoryIds,
      selectedOfferId: state.selectedOfferId,
      offerAutoSelected: state.offerAutoSelected,
      blipKnowsCategory: knowsCategory,
    };
  }

  if (state.phase === 'pass_peek') {
    return {
      phase: 'pass_peek',
      seatNumber,
      totalSeats,
      playerName: player ? player.name : '',
    };
  }

  if (state.phase === 'peek') {
    if (!state.deal || !player) {
      return { phase: 'pass_peek', seatNumber, totalSeats, playerName: '' };
    }
    const category = state.catalog.categoriesById.get(state.deal.categoryId);
    const categoryLabel = category ? category.label : '';

    // Covered card: zero answer text in DOM or accessibility tree
    if (!state.revealedCurrent) {
      return {
        phase: 'peek',
        seatNumber,
        totalSeats,
        playerName: player.name,
        categoryLabel: knowsCategory ? categoryLabel : null,
        revealed: false,
        hasPeeked: state.hasPeekedCurrent,
      };
    }

    const isBlip = player.id === state.deal.blipId;
    if (isBlip) {
      return {
        phase: 'peek',
        seatNumber,
        totalSeats,
        playerName: player.name,
        categoryLabel: knowsCategory ? categoryLabel : null,
        revealed: true,
        hasPeeked: state.hasPeekedCurrent,
        isBlip: true,
      };
    }

    return {
      phase: 'peek',
      seatNumber,
      totalSeats,
      playerName: player.name,
      categoryLabel,
      revealed: true,
      hasPeeked: state.hasPeekedCurrent,
      isBlip: false,
      word: state.deal.secretWord,
    };
  }

  if (state.phase === 'clues') {
    const category = state.deal ? state.catalog.categoriesById.get(state.deal.categoryId) : null;
    const starter = state.deal ? state.players.find((p) => p.id === state.deal.starterId) : null;
    return {
      phase: 'clues',
      categoryLabel: knowsCategory && category ? category.label : null,
      starterName: starter ? starter.name : '',
    };
  }

  if (state.phase === 'vote') {
    const category = state.deal ? state.catalog.categoriesById.get(state.deal.categoryId) : null;
    return {
      phase: 'vote',
      categoryLabel: knowsCategory && category ? category.label : null,
      players: state.players.map((p) => ({ id: p.id, name: p.name })),
      selectedVoteTarget: state.selectedVoteTarget,
    };
  }

  if (state.phase === 'blip_guess') {
    const blipPlayer = state.deal ? state.players.find((p) => p.id === state.deal.blipId) : null;
    const category = state.deal ? state.catalog.categoriesById.get(state.deal.categoryId) : null;
    return {
      phase: 'blip_guess',
      blipName: blipPlayer ? blipPlayer.name : '',
      categoryLabel: category ? category.label : '',
      wordRevealed: state.guessWordRevealed,
      secretWord: state.guessWordRevealed && state.deal ? state.deal.secretWord : null,
    };
  }

  if (state.phase === 'recap') {
    return {
      phase: 'recap',
      recap: state.recap,
      keepScore: state.mix.keepScore,
      players: state.players.map((p) => ({ id: p.id, name: p.name, score: state.scores[p.id] ?? 0 })),
      leaders: getLeaders(state.players, state.scores),
    };
  }

  return { phase: state.phase };
}
