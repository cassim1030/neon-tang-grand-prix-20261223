// Procedural WebAudio: pentatonic night-market BGM loop, engine hum
// pitched by speed, drift hiss, boost sweep, pickup arpeggio,
// countdown beeps and a finish fanfare. No audio files, no network.
// Everything is created after the first user gesture; mute persists
// through the storage helper in main.js.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.step = 0;
    this.engine = null;
    this.engineGain = null;
    this.driftNode = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slideTo = null) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise(dur, vol = 0.15, freq = 1200, when = 0) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  // BGM: D pentatonic pluck melody over a soft bass pulse, 8th notes
  // at 132bpm. Original loop written for the lantern street.
  startBgm() {
    if (!this.ensure() || this.bgmTimer) return;
    const melody = [587, 0, 659, 880, 0, 784, 659, 587, 523, 0, 587, 659, 0, 587, 440, 0,
      587, 0, 659, 880, 1047, 0, 880, 784, 659, 784, 587, 0, 440, 0, 587, 0];
    const bass = [147, 147, 175, 147, 131, 131, 147, 165];
    const tick = () => {
      const i = this.step % melody.length;
      if (melody[i]) this.tone(melody[i], 0.22, 'triangle', 0.11);
      if (i % 4 === 0) this.tone(bass[(i / 4) % bass.length], 0.5, 'sine', 0.16);
      if (i % 2 === 1) this.noise(0.03, 0.025, 6000);
      this.step++;
    };
    tick();
    this.bgmTimer = setInterval(tick, 227);
  }

  stopBgm() {
    if (this.bgmTimer) clearInterval(this.bgmTimer);
    this.bgmTimer = null;
  }

  startEngine() {
    if (!this.ensure() || this.engine) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 70;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start();
    this.engine = osc;
    this.engineGain = gain;
    this.engineFilter = filter;
  }

  // speedPct 0..1.4, boosting adds a bright overtone lift.
  updateEngine(speedPct, boosting, racing) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const freq = 62 + Math.abs(speedPct) * 168 + (boosting ? 42 : 0);
    this.engine.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(380 + Math.abs(speedPct) * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + Math.abs(speedPct) * 0.05 : 0, t, 0.1);
  }

  setDrift(active) {
    if (!this.ensure()) return;
    if (active && !this.driftNode) {
      const len = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400;
      filter.Q.value = 1.4;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.05;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
      this.driftNode = { src, gain };
    } else if (!active && this.driftNode) {
      const node = this.driftNode;
      this.driftNode = null;
      node.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      setTimeout(() => { try { node.src.stop(); } catch { /* already stopped */ } }, 220);
    }
  }

  countBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.14);
  }

  pickup() {
    [784, 988, 1319].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16, i * 0.06));
  }

  boost() {
    this.noise(0.5, 0.12, 900);
    this.tone(320, 0.45, 'sawtooth', 0.07, 0, 980);
  }

  shield() {
    this.tone(523, 0.3, 'sine', 0.15, 0, 784);
    this.tone(1047, 0.35, 'sine', 0.1, 0.08);
  }

  banana() {
    this.tone(660, 0.18, 'triangle', 0.14, 0, 330);
  }

  spin() {
    this.tone(720, 0.7, 'square', 0.1, 0, 140);
    this.noise(0.35, 0.1, 700);
  }

  bump() {
    this.noise(0.12, 0.16, 300);
    this.tone(110, 0.16, 'sine', 0.2, 0, 60);
  }

  wall() {
    this.noise(0.2, 0.18, 500);
    this.tone(90, 0.25, 'sine', 0.22, 0, 45);
  }

  lap(final) {
    const notes = final ? [659, 784, 988, 1319] : [587, 880];
    notes.forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.16, i * 0.1));
  }

  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      this.tone(f, i === 5 ? 0.9 : 0.26, 'triangle', 0.18, i * 0.16));
    this.noise(0.8, 0.05, 5000, 0.5);
  }

  click() {
    this.tone(740, 0.07, 'triangle', 0.1);
  }
}
