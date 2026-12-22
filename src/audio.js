import { CONFIG } from './config.js';

/**
 * Procedural Web Audio synthesizer with comfortable volume limiting.
 */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.muted = !CONFIG.audio.enabled;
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
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : CONFIG.audio.masterVolume, this.ctx.currentTime);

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
      this.masterGain.gain.setTargetAtTime(muted ? 0 : CONFIG.audio.masterVolume, now, 0.02);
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
    if (nowMs - this.lastBounceTime < CONFIG.audio.minBounceIntervalMs) return;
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
      (CONFIG.audio.baseFrequency + normSpeed * (CONFIG.audio.maxFrequency - CONFIG.audio.baseFrequency)) *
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
   * Playful descending "boop-bop" when a name gets knocked out.
   */
  playOut() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.28);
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
