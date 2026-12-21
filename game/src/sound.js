// Synthesised audio: combo pitch ladder, chord pad, event stings.
// No audio files; starts on first key press (autoplay policy).
export class Sound {
  constructor() { this.ctx = null; this.padTimer = 0; this.chord = 0; }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* silent */ }
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }
  tone(freq, dur = 0.16, type = "sine", gain = 0.08) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur);
  }
  success(combo) { this.tone(523 * Math.pow(2, Math.min(combo, 12) / 12), 0.22, "triangle", 0.1); }
  fail() { this.tone(160, 0.3, "sawtooth", 0.05); }
  sting() { this.tone(880, 0.18, "square", 0.045); setTimeout(() => this.tone(1174, 0.22, "square", 0.045), 130); }
  pad(dt, mood) {
    if (!this.ctx) return;
    this.padTimer -= dt;
    if (this.padTimer > 0) return;
    this.padTimer = 2.4;
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]];
    const notes = chords[this.chord++ % chords.length];
    for (const n of notes) this.tone(n, 2.6, "sine", mood === "storm" ? 0.02 : 0.032);
  }
}
