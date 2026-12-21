// Feedback layer: particles, score pops, decaying shake, speed lines.
export class Juice {
  constructor() { this.parts = []; this.pops = []; this.shake = 0; this.flash = 0; }
  burst(x, y, color, n = 26) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 260;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.9, color });
    }
  }
  pop(x, y, text, color = "#5ee08a") { this.pops.push({ x, y, text, color, life: 1.4 }); }
  kick(amount) { this.shake = Math.min(16, this.shake + amount); }
  draw(ctx, w, h, dt, speed) {
    this.shake = Math.max(0, this.shake - dt * 34);
    const ox = (Math.random() - 0.5) * this.shake, oy = (Math.random() - 0.5) * this.shake;
    ctx.save(); ctx.translate(ox, oy);
    if (speed > 96) {
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        const r0 = h * 0.34, r1 = r0 + 60 + speed;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
        ctx.lineTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
    this.parts = this.parts.filter(p => (p.life -= dt) > 0);
    for (const p of this.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color; ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
    this.pops = this.pops.filter(p => (p.life -= dt) > 0);
    ctx.textAlign = "center"; ctx.font = "800 30px system-ui";
    for (const p of this.pops) {
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - (1.4 - p.life) * 46);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
