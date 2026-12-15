// Twin Lanterns — tiny WebAudio synth. No audio files: every sound is a
// few oscillators shaped to feel like festival instruments — a plucked
// string for a find, a wooden knock for a miss, a soft gong for the win.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  // Browsers require a user gesture before audio; call from any handler.
  ensure() {
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  setEnabled(on) {
    this.enabled = on;
    if (on) this.ensure();
  }

  tone({ freq, endFreq, type = 'sine', start = 0, duration = 0.25, gain = 0.2 }) {
    if (!this.enabled || !this.ensure()) return;
    const t0 = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  noise({ start = 0, duration = 0.12, gain = 0.12, freq = 900 }) {
    if (!this.enabled || !this.ensure()) return;
    const t0 = this.ctx.currentTime + start;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.1;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t0);
  }

  // Plucked-string arpeggio; pitch climbs with the streak.
  found(streak = 1) {
    const base = 523.25 * Math.pow(2, Math.min(streak - 1, 7) / 12);
    this.tone({ freq: base, type: 'triangle', duration: 0.34, gain: 0.24 });
    this.tone({ freq: base * 1.5, type: 'sine', start: 0.07, duration: 0.4, gain: 0.18 });
    this.tone({ freq: base * 2, type: 'sine', start: 0.14, duration: 0.5, gain: 0.12 });
    this.noise({ duration: 0.05, gain: 0.05, freq: 3200 });
  }

  // Wooden knock and a falling buzz.
  miss() {
    this.tone({ freq: 196, endFreq: 130, type: 'square', duration: 0.18, gain: 0.07 });
    this.noise({ duration: 0.09, gain: 0.14, freq: 420 });
  }

  // A bell that points the way.
  hint() {
    this.tone({ freq: 1567.98, type: 'sine', duration: 0.7, gain: 0.14 });
    this.tone({ freq: 2093, type: 'sine', start: 0.05, duration: 0.55, gain: 0.07 });
  }

  tick() {
    this.tone({ freq: 1174.66, type: 'sine', duration: 0.07, gain: 0.06 });
  }

  // Gong plus a little pentatonic run.
  levelClear() {
    this.tone({ freq: 196, type: 'sine', duration: 1.4, gain: 0.26 });
    this.tone({ freq: 294, type: 'sine', duration: 1.1, gain: 0.14 });
    this.tone({ freq: 392.5, type: 'sine', duration: 0.9, gain: 0.08 });
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    scale.forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', start: 0.12 + i * 0.11, duration: 0.42, gain: 0.15 });
    });
  }

  gameOver() {
    [392, 329.63, 261.63].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', start: i * 0.22, duration: 0.5, gain: 0.16 });
    });
  }
}
