// juice.js — v2 feedback layer (learned: juice = feedback, tiered).
// Small events whisper, big events shout: trauma-decay shake, particle
// bursts, score popups, speed streaks, landing dust, combo pitch ladder
// is in sound.js. Nothing here changes flight rules or collision.
export class Juice {
  constructor() { this.parts = []; this.pops = []; this.trauma = 0; this.flash = 0; this.flashColor = "255,214,140"; }
  burst(x, y, n, color, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (40 + Math.random() * 190) * power;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: 0.55 + Math.random() * 0.6, age: 0, color, r: 2 + Math.random() * 3.5 });
    }
  }
  pop(text, x, y, color = "#ffd98c") { this.pops.push({ text, x, y, age: 0, color }); }
  hit(tier) { // tier 1 small, 2 medium, 3 large
    this.trauma = Math.min(1, this.trauma + [0, 0.16, 0.38, 0.72][tier]);
    if (tier >= 2) { this.flash = tier === 3 ? 0.34 : 0.18; }
  }
  celebrate(w, h, label, points, combo) {
    this.burst(w / 2, h * 0.42, 42, "#ffb347", 1.25);
    this.burst(w / 2, h * 0.42, 22, "#fff3d6", 0.8);
    this.pop(`+${points}`, w / 2, h * 0.36);
    if (combo > 1) this.pop(`COMBO x${combo}`, w / 2, h * 0.235, "#8ce8ff");
    if (label) this.pop(label, w / 2, h * 0.46, "#ffffff");
    this.hit(2);
  }
  draw(ctx, w, h, dt, plane, time) {
    // speed streaks: readable velocity without touching the model
    if (plane.airborne && plane.speed > 58) {
      ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.35, (plane.speed - 58) / 90)})`; ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const seed = (i * 137.5 + Math.floor(time * 9) * 61) % 997;
        const x = (seed / 997) * w, y = ((seed * 7) % 720) / 720 * h;
        const dx = x - w / 2, dy = y - h / 2, len = 26 + plane.speed * 0.5;
        const m = Math.hypot(dx, dy) || 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx / m * len, y + dy / m * len); ctx.stroke();
      }
      ctx.restore();
    }
    // stall buffet vignette pulse (warning you can feel)
    if (plane.buffet > 0.05) {
      const a = plane.buffet * (0.16 + 0.1 * Math.sin(time * 18));
      const g = ctx.createRadialGradient(w/2, h/2, h*0.32, w/2, h/2, h*0.78);
      g.addColorStop(0, "rgba(255,60,40,0)"); g.addColorStop(1, `rgba(255,60,40,${a})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (this.flash > 0) { ctx.fillStyle = `rgba(${this.flashColor},${this.flash})`; ctx.fillRect(0,0,w,h); this.flash = Math.max(0, this.flash - dt * 1.6); }
    this.parts = this.parts.filter(p => (p.age += dt) < p.life);
    for (const p of this.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= Math.exp(-dt * 1.4);
      ctx.globalAlpha = 1 - p.age / p.life; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.pops = this.pops.filter(p => (p.age += dt) < 1.5);
    ctx.save(); ctx.textAlign = "center"; ctx.font = "800 34px system-ui, sans-serif";
    for (const p of this.pops) {
      const t = p.age / 1.5, scale = 1 + 0.35 * Math.exp(-p.age * 7);
      ctx.save(); ctx.translate(p.x, p.y - t * 64); ctx.scale(scale, scale);
      ctx.globalAlpha = 1 - t * t; ctx.fillStyle = p.color;
      ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 8; ctx.fillText(p.text, 0, 0); ctx.restore();
    }
    ctx.restore();
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
  }
  shakeOffset(time) {
    const s = this.trauma * this.trauma * 16;
    return { x: Math.sin(time * 71) * s, y: Math.cos(time * 83) * s * 0.7 };
  }
}
