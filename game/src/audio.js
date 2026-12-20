// audio.js — everything synthesised, nothing sampled: a puttering
// engine tied to throttle, wind tied to airspeed, a slow Am–F–C–G pad
// whose mood follows night and storm, and chimes that climb a semitone
// per combo link. Starts on first keypress (browser autoplay rules).

export class Sound {
  constructor() { this.ctx = null; this.muted = false; }

  wake() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = [0, 7].map((detune) => {
      const o = ctx.createOscillator(); o.type = "sawtooth";
      o.frequency.value = 62; o.detune.value = detune; o.start(); return o;
    });
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass"; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    for (const o of this.engineOsc) o.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);

    // Wind: filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass"; this.windFilter.frequency.value = 640; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(this.windFilter).connect(this.windGain).connect(this.master);
    noise.start();

    this.padGain = ctx.createGain(); this.padGain.gain.value = 0.05;
    this.padGain.connect(this.master);
    this.chordAt = 0; this.chordIndex = 0;
  }

  // Called every frame with the flight state; cheap parameter ramps only.
  update(f, mood) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 58 + f.throttle * 118 + f.speed * 0.35;
    for (const o of this.engineOsc) o.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineGain.gain.setTargetAtTime(f.airborne || f.speed > 2 ? 0.05 + f.throttle * 0.075 : 0.015, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, f.speed * 0.0026), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + f.speed * 13, t, 0.2);
    // Music layer: one soft chord every four seconds, louder at night
    // and in weather, near-silent on a bright calm morning.
    const target = mood === "night" ? 0.085 : mood === "storm" ? 0.07 : 0.035;
    this.padGain.gain.setTargetAtTime(target, t, 0.8);
    if (t >= this.chordAt) { this.playChord(this.chordIndex++); this.chordAt = t + 4; }
  }

  playChord(index) {
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6],
                    [196, 261.6, 329.6], [196, 246.9, 293.7]]; // Am F C G
    const notes = chords[index % chords.length];
    const t = this.ctx.currentTime;
    for (const freq of notes) {
      const o = this.ctx.createOscillator(); o.type = "triangle"; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.32, t + 1.1);
      g.gain.linearRampToValueAtTime(0, t + 4.2);
      o.connect(g).connect(this.padGain);
      o.start(t); o.stop(t + 4.3);
    }
  }

  blip(freq, dur = 0.16, type = "sine", gain = 0.16) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  chime(combo) { // pitch ladder: each combo link a semitone higher
    const base = 659.3 * Math.pow(2, Math.min(combo, 12) / 12);
    this.blip(base, 0.22); this.blip(base * 1.5, 0.3, "sine", 0.1);
  }
  thud() { this.blip(74, 0.32, "sine", 0.3); }
  shutter() { this.blip(1900, 0.05, "square", 0.06); this.blip(1250, 0.07, "square", 0.05); }
  radio() { this.blip(1180, 0.07, "square", 0.045); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
