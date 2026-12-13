// Every sound in Duskwater is synthesized with WebAudio — no audio files, no network. Casts
// whoosh, bobbers plip, the reel clicks, a rare catch chimes, and under it all the lake
// itself: filtered noise breathing in and out, with the odd evening bird. The context only
// starts on the player's first gesture, as browsers require.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientOn = false;
  }

  /** Create the context on first use (call from a pointer or key handler). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  /** A shared white-noise buffer, made once. */
  noiseBuffer() {
    if (this._noise) return this._noise;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noise = buffer;
    return buffer;
  }

  /** One filtered noise burst: splashes, whooshes, clicks. */
  noise({ dur = 0.3, type = 'lowpass', from = 1200, to = 300, gain = 0.3, q = 0.8 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** One oscillator note with a soft envelope: plips, chimes, dings. */
  tone({ freq = 440, to = null, dur = 0.25, type = 'sine', gain = 0.2, delay = 0 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** The lake bed: slow-breathing filtered noise, plus a bird now and then. */
  startAmbient() {
    if (!this.ctx || this.ambientOn) return;
    this.ambientOn = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.value = 0.045;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    lfo.start();
    const bird = () => {
      if (!this.muted && Math.random() < 0.7) {
        const base = 2100 + Math.random() * 900;
        this.tone({ freq: base, to: base * 1.25, dur: 0.14, gain: 0.035 });
        this.tone({ freq: base * 1.1, to: base * 0.9, dur: 0.18, gain: 0.03, delay: 0.18 });
      }
      setTimeout(bird, 6000 + Math.random() * 9000);
    };
    setTimeout(bird, 3500);
  }

  cast() { this.noise({ dur: 0.45, type: 'bandpass', from: 500, to: 2400, gain: 0.16, q: 1.4 }); }
  splash(big = 1) { this.noise({ dur: 0.35 * big, from: 1600, to: 240, gain: 0.22 * big }); }
  plip() { this.tone({ freq: 720, to: 240, dur: 0.16, gain: 0.14 }); }
  nibble() { this.tone({ freq: 560, to: 300, dur: 0.1, gain: 0.07 }); }
  bite() {
    this.tone({ freq: 980, dur: 0.09, type: 'triangle', gain: 0.16 });
    this.tone({ freq: 1320, dur: 0.12, type: 'triangle', gain: 0.16, delay: 0.09 });
    this.splash(0.7);
  }
  hook() { this.noise({ dur: 0.2, type: 'bandpass', from: 900, to: 2600, gain: 0.14, q: 2 }); }
  reelTick() { this.noise({ dur: 0.03, type: 'highpass', from: 2600, to: 3200, gain: 0.05 }); }
  snap() {
    this.noise({ dur: 0.12, type: 'highpass', from: 1800, to: 4000, gain: 0.2 });
    this.tone({ freq: 300, to: 90, dur: 0.35, type: 'triangle', gain: 0.12, delay: 0.05 });
  }
  escape() { this.splash(0.8); this.tone({ freq: 420, to: 210, dur: 0.3, type: 'triangle', gain: 0.1 }); }
  catchJingle(tier = 0) {
    const notes = [523, 659, 784, 1047, 1319];
    const count = 3 + Math.min(2, tier);
    for (let i = 0; i < count; i++) {
      this.tone({ freq: notes[i], dur: 0.4, type: 'triangle', gain: 0.14, delay: i * 0.09 });
    }
  }
  coin() {
    this.tone({ freq: 1568, dur: 0.12, type: 'square', gain: 0.05 });
    this.tone({ freq: 2093, dur: 0.28, type: 'square', gain: 0.05, delay: 0.07 });
  }
  ui() { this.tone({ freq: 660, dur: 0.07, type: 'triangle', gain: 0.08 }); }
  deny() { this.tone({ freq: 220, to: 180, dur: 0.16, type: 'triangle', gain: 0.1 }); }
}
