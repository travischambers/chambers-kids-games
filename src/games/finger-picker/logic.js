/**
 * Pure, rendering-independent Finger Picker round logic and randomization.
 * Zero DOM dependencies so it can run deterministically under node:test.
 */

export const TIMING = Object.freeze({
  countdownMs: 2000,
  resultGraceMs: 600,
});

export const MODES = Object.freeze(['pick', 'teams', 'order']);

export const MODE_LIMITS = Object.freeze({
  pick: Object.freeze({ min: 1, max: 5, defaultCount: 1 }),
  teams: Object.freeze({ min: 2, max: 5, defaultCount: 2 }),
  order: null,
});

export const TEAM_LABELS = Object.freeze(['A', 'B', 'C', 'D', 'E']);

/**
 * Uniform integer in [0, maxInclusive] using the injected random source.
 */
export function randomIntInclusive(maxInclusive, rng = Math.random) {
  if (maxInclusive <= 0) return 0;
  const r = Math.min(0.9999999999999999, Math.max(0, rng()));
  return Math.floor(r * (maxInclusive + 1));
}

/**
 * Unbiased Fisher-Yates shuffle returning a new array copy.
 */
export function shuffle(items, rng = Math.random) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randomIntInclusive(i, rng);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function clampCountForMode(mode, count) {
  const limits = MODE_LIMITS[mode];
  if (!limits) return count;
  const n = Math.round(Number(count));
  if (!Number.isFinite(n)) return limits.defaultCount;
  return Math.max(limits.min, Math.min(limits.max, n));
}

export function getRequiredContacts(mode, count) {
  if (mode === 'pick') return clampCountForMode('pick', count) + 1;
  if (mode === 'teams') return clampCountForMode('teams', count);
  return 2;
}

/**
 * Compute randomized assignments for a snapshot of entry IDs.
 * Every participant has equal probability under Fisher-Yates.
 */
export function resolveAssignments(mode, count, entryIds, rng = Math.random) {
  const shuffledEntries = shuffle(entryIds, rng);
  const assignments = new Map();

  if (mode === 'pick') {
    const k = clampCountForMode('pick', count);
    const winners = new Set(shuffledEntries.slice(0, k));
    for (const id of entryIds) {
      assignments.set(id, { kind: 'pick', winner: winners.has(id) });
    }
    return assignments;
  }

  if (mode === 'teams') {
    const k = clampCountForMode('teams', count);
    // Randomize team label order so Team A doesn't always get the extra player.
    const teamOrder = shuffle(TEAM_LABELS.slice(0, k), rng);
    for (let i = 0; i < shuffledEntries.length; i += 1) {
      const entryId = shuffledEntries[i];
      const teamIndex = i % k;
      const label = teamOrder[teamIndex];
      const colorIndex = TEAM_LABELS.indexOf(label);
      assignments.set(entryId, { kind: 'team', label, colorIndex });
    }
    return assignments;
  }

  // Order mode: assign unique ranks 1..N
  for (let i = 0; i < shuffledEntries.length; i += 1) {
    assignments.set(shuffledEntries[i], { kind: 'order', rank: i + 1 });
  }
  return assignments;
}

/**
 * Create a Finger Picker state machine controller.
 *
 * Options:
 * - now(): monotonic timestamp in ms (default: performance.now)
 * - rng(): random number in [0, 1) (default: Math.random)
 * - schedule(fn, delayMs): timer factory returning handle
 * - cancel(handle): timer canceler
 * - onChange(event): called on meaningful state transitions
 */
export function createFingerPickerMachine(options = {}) {
  const now = options.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const rng = options.rng || Math.random;
  const schedule = options.schedule || ((fn, ms) => setTimeout(fn, ms));
  const cancel = options.cancel || ((handle) => clearTimeout(handle));
  const onChange = options.onChange || (() => {});

  // Core settings (persisted across rounds; reset on page load)
  let mode = 'pick';
  let storedCount = 1; // Remembered across mode switches; clamped when leaving Order.
  let vibrationEnabled = false;

  // Round state: 'idle' | 'collecting' | 'countdown' | 'results'
  let phase = 'idle';
  let generation = 0;
  let countdownStartedAt = null;
  let countdownEndsAt = null;
  let countdownHandle = null;
  let cleanupHandle = null;
  let revealPulseAt = null;

  // Live contacts keyed by browser pointerId
  // value: { pointerId, entryId, x, y }
  const contacts = new Map();
  let nextEntryId = 1;

  // Frozen results keyed by entryId (independent of reused browser pointerIds!)
  // value: { entryId, x, y, assignment, active }
  const frozenResults = new Map();
  let resultMode = null;
  let resultCount = null;
  let pendingCleanup = false;
  let activeTimerCount = 0;

  function emit(reason, extra = {}) {
    onChange({ reason, snapshot: getSnapshot(), ...extra });
  }

  function clearCountdownTimer() {
    if (countdownHandle !== null) {
      cancel(countdownHandle);
      countdownHandle = null;
      activeTimerCount = Math.max(0, activeTimerCount - 1);
    }
    countdownStartedAt = null;
    countdownEndsAt = null;
  }

  function clearCleanupTimer() {
    if (cleanupHandle !== null) {
      cancel(cleanupHandle);
      cleanupHandle = null;
      activeTimerCount = Math.max(0, activeTimerCount - 1);
    }
    pendingCleanup = false;
  }

  function getActiveCount() {
    return MODE_LIMITS[mode] ? clampCountForMode(mode, storedCount) : storedCount;
  }

  function getRequired() {
    return getRequiredContacts(mode, getActiveCount());
  }

  function isControlsLocked() {
    return contacts.size > 0;
  }

  function setMode(nextMode) {
    if (isControlsLocked()) return false;
    if (!MODES.includes(nextMode)) return false;
    if (mode === nextMode) return true;
    mode = nextMode;
    if (MODE_LIMITS[mode]) {
      storedCount = clampCountForMode(mode, storedCount);
    }
    emit('mode-change');
    return true;
  }

  function setCount(nextCount) {
    if (isControlsLocked()) return false;
    if (!MODE_LIMITS[mode]) return false;
    storedCount = clampCountForMode(mode, nextCount);
    emit('count-change');
    return true;
  }

  function setVibration(enabled) {
    vibrationEnabled = Boolean(enabled);
    emit('vibration-change');
    return vibrationEnabled;
  }

  function clearFrozenResults() {
    frozenResults.clear();
    resultMode = null;
    resultCount = null;
    revealPulseAt = null;
  }

  function startCountdown() {
    clearCountdownTimer();
    generation += 1;
    const myGen = generation;
    const started = now();
    phase = 'countdown';
    countdownStartedAt = started;
    countdownEndsAt = started + TIMING.countdownMs;
    activeTimerCount += 1;
    countdownHandle = schedule(() => {
      if (countdownHandle !== null) {
        countdownHandle = null;
        activeTimerCount = Math.max(0, activeTimerCount - 1);
      }
      resolveCountdown(myGen);
    }, TIMING.countdownMs);
    emit('countdown-start');
  }

  function resolveCountdown(expectedGen) {
    if (expectedGen !== generation) return false;
    if (phase !== 'countdown') return false;
    const required = getRequired();
    if (contacts.size < required) {
      clearCountdownTimer();
      phase = contacts.size > 0 ? 'collecting' : 'idle';
      emit('countdown-canceled');
      return false;
    }

    clearCountdownTimer();
    clearCleanupTimer();

    // Snapshot active entry IDs and freeze assignments once.
    const activeEntries = Array.from(contacts.values());
    const entryIds = activeEntries.map((c) => c.entryId);
    const assignments = resolveAssignments(mode, getActiveCount(), entryIds, rng);

    frozenResults.clear();
    for (const c of activeEntries) {
      frozenResults.set(c.entryId, {
        entryId: c.entryId,
        x: c.x,
        y: c.y,
        assignment: assignments.get(c.entryId),
        active: true,
      });
    }
    resultMode = mode;
    resultCount = getActiveCount();
    revealPulseAt = now();
    phase = 'results';
    emit('reveal', { vibrate: vibrationEnabled });
    return true;
  }

  function pointerDown(pointerId, x, y) {
    if (contacts.has(pointerId)) return false;

    // A new press during the 600 ms grace period clears old results immediately
    // and starts a fresh round with this press as the first participant.
    if (phase === 'results' && contacts.size === 0 && pendingCleanup) {
      clearCleanupTimer();
      clearFrozenResults();
      phase = 'collecting';
    }

    const entryId = nextEntryId;
    nextEntryId += 1;
    contacts.set(pointerId, { pointerId, entryId, x, y });

    if (phase === 'results') {
      // Extra touch while results are shown receives NO assignment and cannot redraw.
      // Track it solely for the all-fingers-lifted condition.
      clearCleanupTimer();
      emit('result-extra-contact');
      return true;
    }

    const required = getRequired();
    if (contacts.size >= required) {
      startCountdown();
    } else {
      clearCountdownTimer();
      phase = 'collecting';
      emit('contact-join');
    }
    return true;
  }

  function pointerMove(pointerId, x, y) {
    const c = contacts.get(pointerId);
    if (!c) return false;
    c.x = x;
    c.y = y;

    if (phase === 'results') {
      const frozen = frozenResults.get(c.entryId);
      if (frozen) {
        frozen.x = x;
        frozen.y = y;
      }
    }
    // Motion alone NEVER restarts the countdown timer.
    return true;
  }

  function pointerEnd(pointerId) {
    const c = contacts.get(pointerId);
    if (!c) return false; // Ignore duplicate end events
    contacts.delete(pointerId);

    if (phase === 'results') {
      const frozen = frozenResults.get(c.entryId);
      if (frozen) {
        // Leave badge at its last position until the final lift.
        frozen.active = false;
      }
      if (contacts.size === 0) {
        clearCleanupTimer();
        generation += 1;
        const myGen = generation;
        pendingCleanup = true;
        activeTimerCount += 1;
        cleanupHandle = schedule(() => {
          if (cleanupHandle !== null) {
            cleanupHandle = null;
            activeTimerCount = Math.max(0, activeTimerCount - 1);
          }
          if (myGen !== generation) return;
          if (phase !== 'results' || contacts.size > 0) return;
          pendingCleanup = false;
          clearFrozenResults();
          phase = 'idle';
          emit('results-cleared');
        }, TIMING.resultGraceMs);
        emit('all-lifted');
      } else {
        emit('result-contact-lift');
      }
      return true;
    }

    // Collecting or countdown phase
    const required = getRequired();
    if (contacts.size === 0) {
      generation += 1;
      clearCountdownTimer();
      phase = 'idle';
      emit('all-lifted');
    } else if (contacts.size >= required) {
      // Departure before reveal invalidates previous deadline and restarts full countdown.
      startCountdown();
    } else {
      generation += 1;
      clearCountdownTimer();
      phase = 'collecting';
      emit('contact-leave');
    }
    return true;
  }

  function abortRound(reason = 'abort') {
    generation += 1;
    clearCountdownTimer();
    clearCleanupTimer();
    contacts.clear();
    clearFrozenResults();
    phase = 'idle';
    emit(reason);
  }

  function getCountdownProgress() {
    if (phase !== 'countdown' || countdownStartedAt === null) return 0;
    const elapsed = now() - countdownStartedAt;
    return Math.max(0, Math.min(1, elapsed / TIMING.countdownMs));
  }

  function getSnapshot() {
    const required = getRequired();
    const count = getActiveCount();
    return {
      phase,
      mode,
      count,
      storedCount,
      vibrationEnabled,
      controlsLocked: isControlsLocked(),
      required,
      contactCount: contacts.size,
      needed: Math.max(0, required - contacts.size),
      countdownStartedAt,
      countdownEndsAt,
      revealPulseAt,
      pendingCleanup,
      activeTimerCount,
      resultMode,
      resultCount,
      contacts: Array.from(contacts.values(), (c) => ({ ...c })),
      results: Array.from(frozenResults.values(), (r) => ({ ...r })),
    };
  }

  function destroy() {
    abortRound('destroy');
  }

  return {
    getSnapshot,
    getCountdownProgress,
    setMode,
    setCount,
    setVibration,
    pointerDown,
    pointerMove,
    pointerEnd,
    abortRound,
    destroy,
  };
}
