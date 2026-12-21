// Hangar aircraft cards: spec bars and a top-down stealth silhouette.
import { AIRCRAFT } from "./missions.js";

export function drawSilhouette(ctx, x, y, s, paint, accent) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, -64); ctx.lineTo(13, -26); ctx.lineTo(78, 26); ctx.lineTo(66, 38);
  ctx.lineTo(16, 26); ctx.lineTo(12, 44); ctx.lineTo(-12, 44); ctx.lineTo(-16, 26);
  ctx.lineTo(-66, 38); ctx.lineTo(-78, 26); ctx.lineTo(-13, -26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(0, -60); ctx.lineTo(10, -24); ctx.lineTo(52, 22); ctx.lineTo(14, 20);
  ctx.lineTo(9, 40); ctx.lineTo(-9, 40); ctx.lineTo(-14, 20); ctx.lineTo(-52, 22);
  ctx.lineTo(-10, -24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d9a83c";
  ctx.beginPath(); ctx.ellipse(0, -34, 6.5, 13, 0, 0, 7); ctx.fill();
  ctx.restore();
}

export function specBars(ctx, x, y, w, craft) {
  const rows = [["Speed", craft.speed / 1.4], ["Range", craft.fuel / 1.35], ["Armor", craft.armor / 1.45]];
  rows.forEach(([label, v], i) => {
    const yy = y + i * 22;
    ctx.fillStyle = "#aebfd2"; ctx.font = "700 12px system-ui"; ctx.textAlign = "left";
    ctx.fillText(label, x, yy + 4);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.roundRect(x + 56, yy - 7, w - 56, 11, 5); ctx.fill();
    ctx.fillStyle = "#57d7e8";
    ctx.beginPath(); ctx.roundRect(x + 56, yy - 7, (w - 56) * Math.min(1, v), 11, 5); ctx.fill();
  });
}
export { AIRCRAFT };
