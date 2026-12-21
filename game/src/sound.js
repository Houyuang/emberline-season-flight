// sound.js — everything is synthesised in the browser: a small radial
// engine, wind over the canopy, and soft chimes for mission beats.
// No audio files, no network.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 620;
    this.oscA = ctx.createOscillator();
    this.oscB = ctx.createOscillator();
    this.oscA.type = "sawtooth";
    this.oscB.type = "square";
    this.oscA.connect(filter);
    this.oscB.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.oscA.start();
    this.oscB.start();

    // Wind: filtered noise, level follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 900;
    band.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(band);
    band.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();
    // Music layer: slow Am-F-C-G pad, synthesised, under the engine.
    this.musicGain=ctx.createGain();this.musicGain.gain.value=0.05;this.musicGain.connect(this.master);
    this.chord=0;const chords=[[220,261.6,329.6],[174.6,220,261.6],[196,246.9,293.7],[164.8,220,329.6]];
    const playChord=()=>{if(!this.ctx)return;const notes=chords[this.chord++%4];const t0=ctx.currentTime;
      notes.forEach(f=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="triangle";o.frequency.value=f;
        g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(this.muted?0.0001:0.5,t0+1.2);
        g.gain.exponentialRampToValueAtTime(0.0001,t0+4.2);o.connect(g);g.connect(this.musicGain);o.start(t0);o.stop(t0+4.3);});};
    playChord();this.musicTimer=setInterval(playChord,4000);
  }
  setMood(night,storm){if(!this.ctx)return;this.musicGain.gain.setTargetAtTime(this.muted?0:night?0.075:storm?0.03:0.05,this.ctx.currentTime,0.5);}

  update(plane) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 46 + plane.throttle * 92 + plane.speed * 0.22;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.05 + plane.throttle * 0.1, t, 0.1);
    this.windGain.gain.setTargetAtTime(
      this.muted ? 0 : Math.min(0.16, plane.speed / 620), t, 0.15);
  }

  chime(kind, combo = 1) {
    if (!this.ctx || this.muted) return;
    const notes = {
      good: [659.25, 987.77],
      bad: [220, 174.61],
      click: [880],
      shutter: [1567.98, 1046.5],
    }[kind] || [660];
    const lift = Math.pow(2, Math.min(7, combo - 1) / 12); // combo pitch ladder
    notes.forEach((freq0, i) => { const freq = freq0 * (kind === 'good' ? lift : 1);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const at = this.ctx.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.16, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(at);
      osc.stop(at + 0.45);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
