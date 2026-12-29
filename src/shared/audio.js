const AUDIO_DEFAULTS = {
  enabled: true,
  masterVolume: 0.42,
  minBounceIntervalMs: 35,
  baseFrequency: 240,
  maxFrequency: 460,
};

/**
 * Procedural Web Audio synthesizer with comfortable volume limiting.
 */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.muted = !AUDIO_DEFAULTS.enabled;
    this.lastBounceTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : AUDIO_DEFAULTS.masterVolume, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : AUDIO_DEFAULTS.masterVolume, now, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Gentle, tactile resonant bounce sound.
   * @param {number} speed - impact speed in px/s
   * @param {number} pan - stereo pan in [-1, 1]
   * @param {string} wallSide - 'top' | 'bottom' | 'left' | 'right' | 'object'
   */
  playBounce(speed = 400, pan = 0, wallSide = 'wall') {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

    const nowMs = performance.now();
    if (nowMs - this.lastBounceTime < AUDIO_DEFAULTS.minBounceIntervalMs) return;
    this.lastBounceTime = nowMs;

    const now = this.ctx.currentTime;
    const normSpeed = Math.max(0.15, Math.min(1, speed / 950));

    // Gentle pitch variation per wall so bounces feel musical & alive
    const sideOffset = {
      top: 1.12,
      right: 1.0,
      bottom: 0.89,
      left: 0.94,
    }[wallSide] || 1.0;

    const baseFreq =
      (AUDIO_DEFAULTS.baseFrequency + normSpeed * (AUDIO_DEFAULTS.maxFrequency - AUDIO_DEFAULTS.baseFrequency)) *
      sideOffset *
      (0.985 + Math.random() * 0.03);

    // Primary warm sine tone
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.12, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.96, now + 0.09);

    // Soft harmonic overtone for a tactile glass/wood ping
    const harmonic = this.ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(baseFreq * 2.02, now);
    harmonic.frequency.exponentialRampToValueAtTime(baseFreq * 1.98, now + 0.06);

    const toneGain = this.ctx.createGain();
    const peak = 0.08 + normSpeed * 0.24;
    toneGain.gain.setValueAtTime(0.0001, now);
    toneGain.gain.linearRampToValueAtTime(peak, now + 0.004);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.0001, now);
    harmonicGain.gain.linearRampToValueAtTime(peak * 0.22, now + 0.003);
    harmonicGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(toneGain);
    harmonic.connect(harmonicGain);

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
      toneGain.connect(panner);
      harmonicGain.connect(panner);
      panner.connect(this.compressor);
    } else {
      toneGain.connect(this.compressor);
      harmonicGain.connect(this.compressor);
    }

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 0.18);
    harmonic.stop(now + 0.08);
  }

  /**
   * Crunchy crack sound when a nameplate loses a life and crumbles.
   */
  playCrack(livesLeft = 2) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Short descending crack thump
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    const startFreq = livesLeft === 2 ? 290 : 220;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * Classic playful referee whistle trill!
   */
  playWhistle() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2480, now);

    // Subtle pea-whistle warble via LFO
    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(34, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(160, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.setValueAtTime(0.11, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.3);
    lfo.stop(now + 0.3);
  }

  /**
   * Tactile sci-fi shockwave whoosh/thump when the player taps to deflect balls.
   */
  playShockwave() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /**
   * Bright shimmering deflection ping when a shield ball blocks a hit.
   */
  playShieldBlock() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /**
   * Big satisfying explosion boom when a name gets hit!
   */
  playOut() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Deep sub-bass thump
    const boom = this.ctx.createOscillator();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(160, now);
    boom.frequency.exponentialRampToValueAtTime(36, now + 0.38);

    const boomFilter = this.ctx.createBiquadFilter();
    boomFilter.type = 'lowpass';
    boomFilter.frequency.setValueAtTime(420, now);
    boomFilter.frequency.exponentialRampToValueAtTime(80, now + 0.38);

    const boomGain = this.ctx.createGain();
    boomGain.gain.setValueAtTime(0.0001, now);
    boomGain.gain.linearRampToValueAtTime(0.45, now + 0.008);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    boom.connect(boomFilter);
    boomFilter.connect(boomGain);
    boomGain.connect(this.compressor);
    boom.start(now);
    boom.stop(now + 0.44);

    // Filtered noise burst for crunchy crackle
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.28);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(750, now);
    noiseFilter.Q.setValueAtTime(0.8, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.32, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.compressor);
    noise.start(now);
  }

  /**
   * Cheerful chime arpeggio for the last name standing.
   */
  playWinner() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }
}

export const audio = new AudioEngine();
