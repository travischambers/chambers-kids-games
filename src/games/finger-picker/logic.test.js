import assert from 'node:assert/strict';
import {
  TIMING,
  createFingerPickerMachine,
  resolveAssignments,
} from './logic.js';

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

function createFakeClock() {
  let time = 0;
  let nextId = 1;
  const timers = new Map();

  return {
    now: () => time,
    schedule(fn, delayMs) {
      const id = nextId;
      nextId += 1;
      timers.set(id, { id, at: time + delayMs, fn, canceled: false });
      return id;
    },
    cancel(id) {
      const t = timers.get(id);
      if (t) {
        t.canceled = true;
        timers.delete(id);
      }
    },
    advance(ms) {
      const target = time + ms;
      while (true) {
        let earliest = null;
        for (const t of timers.values()) {
          if (t.canceled) continue;
          if (t.at <= target && (!earliest || t.at < earliest.at || (t.at === earliest.at && t.id < earliest.id))) {
            earliest = t;
          }
        }
        if (!earliest) break;
        time = earliest.at;
        timers.delete(earliest.id);
        earliest.fn();
      }
      time = target;
    },
    pendingCount() {
      return timers.size;
    },
  };
}

function createSeededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Pick 2 with two fingers held for five seconds waits for one more finger', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(1),
  });

  machine.setMode('pick');
  machine.setCount(2);
  machine.pointerDown(1, 100, 100);
  machine.pointerDown(2, 200, 200);

  clock.advance(5000);
  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'collecting');
  assert.equal(snap.contactCount, 2);
  assert.equal(snap.needed, 1);
  assert.equal(clock.pendingCount(), 0);
});

test('Pick 2 with six fingers highlights exactly two distinct winners', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(7),
  });

  machine.setMode('pick');
  machine.setCount(2);
  for (let i = 1; i <= 6; i += 1) {
    machine.pointerDown(i, i * 40, 200);
  }
  clock.advance(TIMING.countdownMs);

  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'results');
  const winners = snap.results.filter((r) => r.assignment.winner);
  assert.equal(winners.length, 2);
  assert.equal(new Set(winners.map((w) => w.entryId)).size, 2);
  assert.equal(snap.results.length, 6);
});

test('Teams 3 with eight fingers gives sizes 3, 3, 2 in some order and assigns every participant once', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(19),
  });

  machine.setMode('teams');
  machine.setCount(3);
  for (let i = 1; i <= 8; i += 1) {
    machine.pointerDown(i, i * 35, 180);
  }
  clock.advance(TIMING.countdownMs);

  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'results');
  assert.equal(snap.results.length, 8);
  assert.equal(new Set(snap.results.map((r) => r.entryId)).size, 8);

  const counts = new Map();
  for (const r of snap.results) {
    assert.equal(r.assignment.kind, 'team');
    counts.set(r.assignment.label, (counts.get(r.assignment.label) || 0) + 1);
  }
  const sizes = Array.from(counts.values()).sort((a, b) => b - a);
  assert.deepEqual(sizes, [3, 3, 2]);
});

test('Teams 5 with five fingers assigns five unique team labels', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(23),
  });

  machine.setMode('teams');
  machine.setCount(5);
  for (let i = 1; i <= 5; i += 1) {
    machine.pointerDown(i, i * 50, 220);
  }
  clock.advance(TIMING.countdownMs);

  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'results');
  const labels = new Set(snap.results.map((r) => r.assignment.label));
  assert.equal(labels.size, 5);
  assert.deepEqual(Array.from(labels).sort(), ['A', 'B', 'C', 'D', 'E']);
});

test('Order with seven fingers assigns exactly integers 1-7 with no gaps or duplicates', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(31),
  });

  machine.setMode('order');
  for (let i = 1; i <= 7; i += 1) {
    machine.pointerDown(i, i * 40, 250);
  }
  clock.advance(TIMING.countdownMs);

  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'results');
  const ranks = snap.results.map((r) => r.assignment.rank).sort((a, b) => a - b);
  assert.deepEqual(ranks, [1, 2, 3, 4, 5, 6, 7]);
});

test('Eligible at 0 ms, another finger joins at 1,900 ms -> no reveal at 2,000 ms, reveal at 3,900 ms', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(41),
  });

  // Pick 1 requires 2 fingers
  machine.pointerDown(1, 100, 100);
  machine.pointerDown(2, 200, 100);
  assert.equal(machine.getSnapshot().phase, 'countdown');

  clock.advance(1900);
  machine.pointerDown(3, 300, 100);

  clock.advance(100); // t = 2,000 ms
  assert.equal(machine.getSnapshot().phase, 'countdown');

  clock.advance(1899); // t = 3,899 ms
  assert.equal(machine.getSnapshot().phase, 'countdown');

  clock.advance(1); // t = 3,900 ms
  assert.equal(machine.getSnapshot().phase, 'results');
  assert.equal(machine.getSnapshot().results.length, 3);
});

test('Finger moves across another during countdown -> identity stays attached and deadline unchanged', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(55),
  });

  machine.pointerDown(1, 100, 100);
  machine.pointerDown(2, 300, 100);
  const initialDeadline = machine.getSnapshot().countdownEndsAt;
  const entry1 = machine.getSnapshot().contacts.find((c) => c.pointerId === 1).entryId;

  clock.advance(900);
  machine.pointerMove(1, 320, 100);
  machine.pointerMove(2, 90, 100);

  const afterMove = machine.getSnapshot();
  assert.equal(afterMove.countdownEndsAt, initialDeadline);
  assert.equal(afterMove.contacts.find((c) => c.pointerId === 1).entryId, entry1);
  assert.equal(afterMove.contacts.find((c) => c.pointerId === 1).x, 320);

  clock.advance(1100);
  assert.equal(machine.getSnapshot().phase, 'results');
});

test('A departure leaving too few players cancels the pending reveal', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(61),
  });

  machine.pointerDown(1, 100, 100);
  machine.pointerDown(2, 200, 100);
  clock.advance(1200);
  machine.pointerEnd(2);

  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'collecting');
  assert.equal(clock.pendingCount(), 0);

  clock.advance(5000);
  assert.equal(machine.getSnapshot().phase, 'collecting');
});

test('A player lifts and rejoins after reveal -> original result remains fixed and no extra entry wins', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(73),
  });

  machine.pointerDown(1, 100, 100);
  machine.pointerDown(2, 200, 100);
  machine.pointerDown(3, 300, 100);
  clock.advance(TIMING.countdownMs);

  const before = machine.getSnapshot().results.map((r) => ({
    entryId: r.entryId,
    winner: r.assignment.winner,
  }));

  // Player 2 lifts and rejoins with the SAME pointerId (simulating browser reuse)
  machine.pointerEnd(2);
  machine.pointerDown(2, 250, 260);
  clock.advance(3000);

  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'results');
  assert.equal(snap.results.length, 3);
  const after = snap.results.map((r) => ({
    entryId: r.entryId,
    winner: r.assignment.winner,
  }));
  assert.deepEqual(after, before);
  assert.equal(snap.results.filter((r) => r.assignment.winner).length, 1);
});

test('New round starts 200 ms after last lift -> first new finger registers and old cleanup cannot erase it', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(89),
  });

  machine.pointerDown(1, 100, 100);
  machine.pointerDown(2, 200, 100);
  clock.advance(TIMING.countdownMs);
  assert.equal(machine.getSnapshot().phase, 'results');

  machine.pointerEnd(1);
  machine.pointerEnd(2);
  assert.equal(machine.getSnapshot().pendingCleanup, true);

  clock.advance(200);
  machine.pointerDown(10, 150, 150);
  assert.equal(machine.getSnapshot().phase, 'collecting');
  assert.equal(machine.getSnapshot().contactCount, 1);

  // Advance past the original 600 ms grace window
  clock.advance(600);
  const snap = machine.getSnapshot();
  assert.equal(snap.phase, 'collecting');
  assert.equal(snap.contactCount, 1);
  assert.equal(snap.contacts[0].pointerId, 10);
});

test('Page goes into background during countdown -> no stale result on return', () => {
  const clock = createFakeClock();
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(97),
  });

  machine.pointerDown(1, 100, 100);
  machine.pointerDown(2, 200, 100);
  clock.advance(1000);
  machine.abortRound('pagehide');

  assert.equal(machine.getSnapshot().phase, 'idle');
  assert.equal(machine.getSnapshot().contactCount, 0);
  assert.equal(clock.pendingCount(), 0);

  clock.advance(5000);
  assert.equal(machine.getSnapshot().phase, 'idle');
  assert.equal(machine.getSnapshot().results.length, 0);
});

test('Pick 4 -> Teams -> Order -> Pick keeps count at 4', () => {
  const machine = createFingerPickerMachine();
  assert.equal(machine.getSnapshot().mode, 'pick');
  assert.equal(machine.getSnapshot().count, 1);
  assert.equal(machine.getSnapshot().vibrationEnabled, false);

  machine.setCount(4);
  assert.equal(machine.getSnapshot().count, 4);

  machine.setMode('teams');
  assert.equal(machine.getSnapshot().count, 4);

  machine.setMode('order');
  assert.equal(machine.getSnapshot().storedCount, 4);

  machine.setMode('pick');
  assert.equal(machine.getSnapshot().count, 4);
});

test('Teams randomization randomizes which team gets extra player', () => {
  const firstExtraLabels = new Set();
  for (let seed = 1; seed <= 40; seed += 1) {
    const out = resolveAssignments('teams', 3, [1, 2, 3, 4], createSeededRng(seed));
    const counts = new Map();
    for (const a of out.values()) {
      counts.set(a.label, (counts.get(a.label) || 0) + 1);
    }
    for (const [label, cnt] of counts) {
      if (cnt === 2) firstExtraLabels.add(label);
    }
  }
  assert.ok(firstExtraLabels.size >= 2, 'Expected extra player team label to vary across draws');
});

test('12 consecutive rounds leave zero stuck contacts or accumulating timers', () => {
  const clock = createFakeClock();
  const reveals = [];
  const machine = createFingerPickerMachine({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    rng: createSeededRng(1234),
    onChange({ reason }) {
      if (reason === 'reveal') reveals.push(clock.now());
    },
  });

  for (let round = 1; round <= 12; round += 1) {
    machine.pointerDown(100 + round, 80, 120);
    machine.pointerDown(200 + round, 220, 120);
    clock.advance(TIMING.countdownMs);
    assert.equal(machine.getSnapshot().phase, 'results');
    machine.pointerEnd(100 + round);
    machine.pointerEnd(200 + round);
    // Duplicate end event should be harmlessly ignored
    machine.pointerEnd(200 + round);
    clock.advance(TIMING.resultGraceMs);
    assert.equal(machine.getSnapshot().phase, 'idle');
    assert.equal(machine.getSnapshot().contactCount, 0);
    assert.equal(clock.pendingCount(), 0);
    assert.equal(machine.getSnapshot().activeTimerCount, 0);
  }
  assert.equal(reveals.length, 12);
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
