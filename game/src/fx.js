// fx.js — feel, kept apart from rules: particle bursts, floating score
// popups, trauma-decay screen shake, speed streaks and the combo chain.
// Nothing here can change a score; it only makes scores land.

export class Juice {
  constructor() {
    this.particles = [];
    this.popups = [];
    this.trauma = 0;
    this.flash = 0;
    this.combo = 0;
    this.bestCombo = 0;
  }

  burst(x, y, colour, count = 26, speed = 190) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
                            life: 0.9 + Math.random() * 0.7, t: 0, colour,
                            size: 2 + Math.random() * 3.5 });
    }
  }

  popup(x, y, text, colour = "#ffe9a8", big = false) {
    this.popups.push({ x, y, text, colour, big, t: 0 });
  }

  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }
  hitFlash() { this.flash = 0.55; }

  // A success extends the chain and pays +25% per link; a miss breaks it.
  chainSuccess(base, doubleCombo = false) {
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const mult = 1 + 0.25 * (this.combo - 1) * (doubleCombo ? 2 : 1);
    return { points: Math.round(base * mult), combo: this.combo, mult };
  }
  chainMiss() { const lost = this.combo; this.combo = 0; return lost; }

  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    for (const p of this.particles) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    }
    this.particles = this.particles.filter((p) => p.t < p.life);
    for (const p of this.popups) { p.t += dt; p.y -= dt * 44; }
    this.popups = this.popups.filter((p) => p.t < 1.6);
  }

  shakeOffset() {
    const s = this.trauma * this.trauma * 16;
    return { x: (Math.random() * 2 - 1) * s, y: (Math.random() * 2 - 1) * s };
  }

  draw(ctx, w, h, speedFrac, stalling) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (speedFrac > 0.62) { // wind streaks past the canopy
      ctx.strokeStyle = `rgba(255,255,255,${(speedFrac - 0.62) * 0.9})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const y = ((i * 173 + performance.now() / 3) % h);
        const x = (i * 389) % w;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 46 - speedFrac * 60, y + 6); ctx.stroke();
      }
    }
    if (stalling) { // buffet vignette closes in
      const g = ctx.createRadialGradient(w/2, h/2, h*0.32, w/2, h/2, h*0.78);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(60,8,8,0.5)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,240,210,${this.flash * 0.5})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.textAlign = "center";
    for (const p of this.popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 1.6);
      ctx.font = `800 ${p.big ? 40 : 26}px "Avenir Next", sans-serif`;
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(20,16,8,0.65)";
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.colour; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }
}
