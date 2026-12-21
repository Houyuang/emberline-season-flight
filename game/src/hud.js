// HUD + panels. One colour, one meaning: amber = objective, cyan = data,
// green = success, red = danger, slate = labels. Glass panels with an
// amber top line and corner brackets; whole-frame safe margins.
export const C = {
  amber: "#f5b83d", cyan: "#57d7e8", green: "#5ee08a", red: "#ff6a5e",
  slate: "#aebfd2", ink: "#eef4fb", panel: "rgba(10,18,30,0.78)",
};

export function panel(ctx, x, y, w, h, title) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(22,34,52,0.92)"); g.addColorStop(1, "rgba(8,14,24,0.92)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(140,175,210,0.45)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = C.amber; ctx.fillRect(x + 18, y, Math.min(120, w - 36), 3);
  ctx.strokeStyle = C.amber; ctx.lineWidth = 2.5;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx + dx * 18, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 18); ctx.stroke();
  }
  if (title) {
    ctx.fillStyle = C.ink; ctx.font = "800 21px system-ui"; ctx.textAlign = "left";
    ctx.fillText(title, x + 22, y + 36);
  }
}

export function drawHUD(ctx, w, h, s) {
  // top-left objective card
  panel(ctx, 18, 16, 448, 104);
  ctx.fillStyle = C.slate; ctx.font = "700 12px system-ui"; ctx.textAlign = "left";
  ctx.fillText(`SORTIE ${s.sortieIdx + 1}/12 · ${s.sortie.place.toUpperCase()} · ${s.sortie.time.toUpperCase()}`, 38, 42);
  ctx.fillStyle = C.amber; ctx.font = "800 22px system-ui";
  ctx.fillText(s.objective, 38, 72);
  ctx.fillStyle = C.cyan; ctx.font = "600 14px system-ui";
  ctx.fillText(s.objectiveSub, 38, 96);

  // top-right score + combo + rival split
  panel(ctx, w - 300, 16, 282, 104);
  ctx.textAlign = "right";
  ctx.fillStyle = C.slate; ctx.font = "700 12px system-ui";
  ctx.fillText("SCORE", w - 38, 42);
  ctx.fillStyle = C.ink; ctx.font = "800 40px system-ui";
  ctx.fillText(String(s.score), w - 38, 82);
  ctx.font = "700 15px system-ui";
  ctx.fillStyle = s.combo > 1 ? C.green : C.slate;
  ctx.fillText(s.combo > 1 ? `COMBO x${s.combo}` : `${s.coins}c`, w - 38, 106);
  ctx.textAlign = "left";
  ctx.fillStyle = s.split >= 0 ? C.green : C.red; ctx.font = "800 17px system-ui";
  ctx.fillText(`vs Mara ${s.split >= 0 ? "+" : ""}${s.split.toFixed(1)}s`, w - 282, 106);

  // compass strip
  const cw = 420, cx = w / 2 - cw / 2;
  ctx.fillStyle = "rgba(10,18,30,0.55)";
  ctx.beginPath(); ctx.roundRect(cx, 16, cw, 34, 10); ctx.fill();
  ctx.font = "700 13px system-ui"; ctx.textAlign = "center";
  const heading = ((Math.round(s.bank * 40 + s.t * 2) % 360) + 360) % 360;
  for (let d = -60; d <= 60; d += 20) {
    const val = (heading + d + 360) % 360;
    const label = val === 0 ? "N" : val === 90 ? "E" : val === 180 ? "S" : val === 270 ? "W" : String(val);
    ctx.fillStyle = d === 0 ? C.amber : C.slate;
    ctx.fillText(label, w / 2 + d * 3.2, 38);
  }
  ctx.fillStyle = C.amber;
  ctx.beginPath(); ctx.moveTo(w / 2 - 6, 52); ctx.lineTo(w / 2 + 6, 52); ctx.lineTo(w / 2, 60); ctx.fill();

  // bottom-left instruments
  panel(ctx, 18, h - 146, 300, 128);
  const rows = [
    ["SPD", `${Math.round(s.speed * 3.6)} km/h`, C.cyan],
    ["ALT", `${Math.round(s.alt)} m`, C.cyan],
    ["WIND", `${s.wind.toFixed(1)} m/s`, s.wind > 3 ? C.red : C.amber],
    ["FUEL", `${Math.round(s.fuel)}%`, s.fuel < 25 ? C.red : C.green],
  ];
  rows.forEach(([k, v, col], i) => {
    const y = h - 112 + i * 26;
    ctx.fillStyle = C.slate; ctx.font = "700 12px system-ui"; ctx.textAlign = "left";
    ctx.fillText(k, 38, y);
    ctx.fillStyle = col; ctx.font = "800 19px system-ui"; ctx.textAlign = "right";
    ctx.fillText(v, 298, y);
  });

  // bottom-right season / medals / keys
  panel(ctx, w - 318, h - 132, 300, 114);
  ctx.textAlign = "left"; ctx.fillStyle = C.slate; ctx.font = "700 12px system-ui";
  ctx.fillText("SEASON", w - 298, h - 98);
  ctx.fillStyle = C.ink; ctx.font = "800 19px system-ui";
  ctx.fillText(`${s.done}/12 sorties · ${s.medals}/24 medals`, w - 298, h - 72);
  ctx.fillStyle = C.slate; ctx.font = "600 13px system-ui";
  ctx.fillText("H hangar · L board · K medals · O school", w - 298, h - 46);
  ctx.fillText("Arrows steer · W/S throttle · X drop · P photo", w - 298, h - 26);

  if (s.thermal) {
    ctx.fillStyle = "rgba(90,60,10,0.75)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 190, 66, 380, 36, 10); ctx.fill();
    ctx.fillStyle = "#ffd678"; ctx.font = "800 17px system-ui"; ctx.textAlign = "center";
    ctx.fillText(`THERMAL ${s.thermal.name} +${s.thermal.lift.toFixed(1)} m/s`, w / 2, 90);
  }
  if (s.event) {
    ctx.fillStyle = "rgba(90,20,16,0.82)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 280, 110, 560, 40, 10); ctx.fill();
    ctx.fillStyle = "#ffd9d2"; ctx.font = "800 18px system-ui"; ctx.textAlign = "center";
    ctx.fillText(s.event, w / 2, 136);
  }
  if (s.radio) {
    ctx.fillStyle = "rgba(10,30,34,0.8)";
    ctx.beginPath(); ctx.roundRect(18, 132, 430, 38, 10); ctx.fill();
    ctx.fillStyle = "#b9f2e4"; ctx.font = "600 15px system-ui"; ctx.textAlign = "left";
    ctx.fillText(`Pip: ${s.radio}`, 34, 157);
  }
  if (s.toast) {
    ctx.fillStyle = "rgba(10,18,30,0.85)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 260, h - 190, 520, 46, 12); ctx.fill();
    ctx.fillStyle = C.green; ctx.font = "800 20px system-ui"; ctx.textAlign = "center";
    ctx.fillText(s.toast, w / 2, h - 160);
  }
  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(4,8,16,0.38)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}
