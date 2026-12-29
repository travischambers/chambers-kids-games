import assert from 'node:assert/strict';
import { AudioEngine } from './audio.js';

function createFakeAudioContext({ state = 'running', throwOnOsc = false } = {}) {
  const oscillators = [];
  const gains = [];
  const connections = [];
  let resumed = 0;

  function makeParam() {
    const events = [];
    return {
      events,
      setValueAtTime(val, t) { events.push(['set', val, t]); },
      linearRampToValueAtTime(val, t) { events.push(['linear', val, t]); },
      exponentialRampToValueAtTime(val, t) { events.push(['exp', val, t]); },
      setTargetAtTime(val, t, tc) { events.push(['target', val, t, tc]); },
      cancelScheduledValues(t) { events.push(['cancel', t]); },
    };
  }

  const ctx = {
    currentTime: 10,
    sampleRate: 44100,
    state,
    destination: { kind: 'destination' },
    oscillators,
    gains,
    connections,
    get resumed() { return resumed; },
    resume() {
      resumed += 1;
      ctx.state = 'running';
      return Promise.resolve();
    },
    createDynamicsCompressor() {
      const node = {
        kind: 'compressor',
        threshold: makeParam(),
        knee: makeParam(),
        ratio: makeParam(),
        attack: makeParam(),
        release: makeParam(),
        connect(dest) { connections.push([node, dest]); },
      };
      return node;
    },
    createGain() {
      const node = {
        kind: 'gain',
        gain: makeParam(),
        connect(dest) { connections.push([node, dest]); },
      };
      gains.push(node);
      return node;
    },
    createOscillator() {
      if (throwOnOsc) throw new Error('Audio device busy');
      const node = {
        kind: 'oscillator',
        type: 'sine',
        frequency: makeParam(),
        startedAt: null,
        stoppedAt: null,
        connect(dest) { connections.push([node, dest]); },
        start(t) { node.startedAt = t; },
        stop(t) { node.stoppedAt = t; },
      };
      oscillators.push(node);
      return node;
    },
  };

  return ctx;
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

test('AudioEngine keeps Web Audio internals private', () => {
  const fake = createFakeAudioContext();
  const engine = new AudioEngine({ createContext: () => fake });
  engine.unlock();
  assert.equal(engine.ctx, undefined);
  assert.equal(engine.compressor, undefined);
  assert.equal(engine.masterGain, undefined);
});

test('unlock initializes compressor -> masterGain -> destination once and resumes suspended context', () => {
  let created = 0;
  const fake = createFakeAudioContext({ state: 'suspended' });
  const engine = new AudioEngine({
    createContext: () => {
      created += 1;
      return fake;
    },
  });

  engine.unlock();
  engine.unlock();
  assert.equal(created, 1);
  assert.equal(fake.resumed, 1);
  assert.equal(fake.connections.length, 2);
  assert.equal(fake.connections[0][0].kind, 'compressor');
  assert.equal(fake.connections[0][1].kind, 'gain');
  assert.equal(fake.connections[1][1].kind, 'destination');
});

test('playTone respects mute and non-running state', () => {
  const fake = createFakeAudioContext({ state: 'suspended' });
  const engine = new AudioEngine({ createContext: () => fake });
  assert.equal(engine.playTone({ freq: 440 }), false);

  engine.unlock();
  assert.equal(engine.playTone({ freq: 440 }), true);
  assert.equal(fake.oscillators.length, 1);

  engine.toggleMute();
  assert.equal(engine.isMuted(), true);
  assert.equal(engine.playTone({ freq: 440 }), false);
  assert.equal(fake.oscillators.length, 1);
});

test('playTone schedules frequency sweeps and multi-step ramps', () => {
  const fake = createFakeAudioContext();
  const engine = new AudioEngine({ createContext: () => fake });
  engine.unlock();

  assert.equal(
    engine.playTone({ type: 'triangle', freq: 220, endFreq: 440, duration: 0.2, volume: 0.15 }),
    true
  );
  const osc1 = fake.oscillators[0];
  assert.equal(osc1.type, 'triangle');
  assert.deepEqual(osc1.frequency.events, [
    ['set', 220, 10],
    ['exp', 440, 10.2],
  ]);

  assert.equal(
    engine.playTone({
      type: 'sine',
      freq: 200,
      duration: 0.24,
      ramps: [
        { freq: 420, at: 0.08 },
        { freq: 140, at: 0.22 },
      ],
    }),
    true
  );
  const osc2 = fake.oscillators[1];
  assert.deepEqual(osc2.frequency.events, [
    ['set', 200, 10],
    ['exp', 420, 10.08],
    ['exp', 140, 10.22],
  ]);
});

test('playSequence staggers notes and playWinner delegates through it', () => {
  const fake = createFakeAudioContext();
  const engine = new AudioEngine({ createContext: () => fake });
  engine.unlock();

  const count = engine.playSequence([440, 660, 880], { step: 0.1, duration: 0.15 });
  assert.equal(count, 3);
  assert.deepEqual(
    fake.oscillators.map((o) => Number(o.startedAt.toFixed(2))),
    [10, 10.1, 10.2]
  );

  engine.playWinner();
  assert.equal(fake.oscillators.length, 7);
});

test('playTone swallows adapter errors safely', () => {
  const fake = createFakeAudioContext({ throwOnOsc: true });
  const engine = new AudioEngine({ createContext: () => fake });
  engine.unlock();
  assert.equal(engine.playTone({ freq: 440 }), false);
});

console.log(`\n${passed} passed, 0 failed`);
