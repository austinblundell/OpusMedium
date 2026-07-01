// Lightweight procedural sound effects via WebAudio (no asset files).
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }
  resume() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _env(node, gain, dur, attack = 0.005) {
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g);
    g.connect(this.ctx.destination);
    return g;
  }

  bounce(strength = 1) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    const f = 90 + strength * 40;
    o.frequency.setValueAtTime(f, this.ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(f * 0.5, this.ctx.currentTime + 0.12);
    this._env(o, Math.min(0.5, 0.2 + strength * 0.15), 0.18);
    o.start();
    o.stop(this.ctx.currentTime + 0.2);
  }

  rim() {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(320, this.ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(180, this.ctx.currentTime + 0.1);
    this._env(o, 0.18, 0.14);
    o.start();
    o.stop(this.ctx.currentTime + 0.16);
  }

  swish() {
    if (!this.ctx) return;
    // filtered noise burst
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.35, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5000;
    bp.Q.value = 1.2;
    src.connect(bp);
    this._env(bp, 0.35, 0.32);
    src.start();
  }

  horn() {
    if (!this.ctx) return;
    [0, 0.001].forEach((d, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 220 + i * 3;
      const g = this._env(o, 0.14, 0.9, 0.02);
      o.start(this.ctx.currentTime + d);
      o.stop(this.ctx.currentTime + 0.9);
    });
  }

  whistle() {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(2400, this.ctx.currentTime);
    o.frequency.linearRampToValueAtTime(2600, this.ctx.currentTime + 0.15);
    this._env(o, 0.12, 0.25);
    o.start();
    o.stop(this.ctx.currentTime + 0.28);
  }
}
