// Rendering: graded sky, faceted valley, lake and village detail,
// thermal columns, and the Baidi-class fighter drawn as a faceted
// stealth shape — diamond nose, DSI bumps, trapezoidal wing, canted
// twin tails, twin afterburners, gold canopy. Own stylised geometry.
import { groundHeight, scatter, LANDMARKS } from "./terrain.js";
import { THERMALS } from "./missions.js";

const SKIES = {
  dawn: ["#1d2c52", "#3d4f7d", "#8a6a7a", "#d98d5f", "#f2c184"],
  noon: ["#2a5d9e", "#4a86c4", "#7fb2dc", "#b9d9ee", "#e8f3f8"],
  dusk: ["#252a52", "#4a3d6e", "#8a5570", "#d97f52", "#f4b878"],
  night: ["#060b1e", "#0d1836", "#1a2a52", "#2c3f6e", "#46598a"],
  fog: ["#5a6a78", "#7d8f9c", "#a3b4bc", "#c2d0d4", "#dde6e6"],
  storm: ["#232b3a", "#39465a", "#55677c", "#7d8fa3", "#a8b6c2"],
};

export function project(cam, x, y, z, w, h) {
  const dz = z - cam.z;
  if (dz < 12) return null;
  const s = 620 / dz;
  return { x: w / 2 + (x - cam.x) * s, y: h * 0.52 - (y - cam.y) * s, s, dz };
}

export function drawWorld(ctx, w, h, cam, sortie, t) {
  const sky = SKIES[sortie.time] || SKIES.noon;
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.forEach((c, i) => g.addColorStop(i / (sky.length - 1), c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  if (sortie.time === "night") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173) % w, sy = (i * 97) % (h * 0.45);
      ctx.fillRect(sx, sy, 2, 2);
    }
    // aurora ribbons on the finale nights
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle = `rgba(${80 + band * 40},255,${180 - band * 30},${0.20 - band * 0.05})`;
      ctx.lineWidth = 16 - band * 4; ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = h * 0.16 + Math.sin(x * 0.008 + t * 0.4 + band) * 26 + band * 22;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  // sun / moon disc
  ctx.fillStyle = sortie.time === "night" ? "#e8ecf4" : "#fff2cf";
  ctx.beginPath(); ctx.arc(w * 0.78, h * 0.2, sortie.time === "night" ? 20 : 30, 0, 7); ctx.fill();

  // far ridge silhouettes (parallax)
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? "rgba(58,84,110,0.75)" : "rgba(84,112,140,0.55)";
    ctx.beginPath(); ctx.moveTo(0, h * 0.56);
    for (let x = 0; x <= w; x += 40) {
      const y = h * 0.56 - 40 - layer * 30
        - Math.abs(Math.sin(x * 0.006 + layer * 2.4 + cam.z * 0.00004)) * (90 - layer * 26);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h * 0.62); ctx.lineTo(0, h * 0.62); ctx.fill();
  }

  // terrain strips, far to near, five colour bands by height
  const bands = ["#3d5a4a", "#2f6b46", "#4a8a52", "#7aa85e", "#c9d4d8"];
  for (let i = 26; i >= 0; i--) {
    const z = cam.z + 240 + i * 190;
    const pts = [];
    for (let x = -1400; x <= 1400; x += 175) {
      const p = project(cam, x, groundHeight(x, z % 8600), z, w, h);
      if (p) pts.push(p);
    }
    if (pts.length < 2) continue;
    const midH = groundHeight(0, z % 8600);
    ctx.fillStyle = bands[Math.max(0, Math.min(4, Math.floor((midH + 80) / 110)))];
    if (sortie.terrain === "glacier") ctx.fillStyle = i % 2 ? "#dfe9ee" : "#c3d6e2";
    if (sortie.terrain === "canyon") ctx.fillStyle = i % 2 ? "#a8643e" : "#8a4f30";
    ctx.beginPath();
    pts.forEach((p, j) => j === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.lineTo(w + 80, h + 40); ctx.lineTo(-80, h + 40); ctx.fill();
  }

  // patchwork fields + river + road near the valley floor
  ctx.strokeStyle = "rgba(240,230,200,0.5)"; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const z = cam.z + 200 + i * 210;
    const p = project(cam, Math.sin(z * 0.0011) * 260 - 160, groundHeight(-160, z % 8600) + 6, z, w, h);
    if (p) i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,180,220,0.75)"; ctx.lineWidth = 7; ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const z = cam.z + 200 + i * 210;
    const p = project(cam, Math.cos(z * 0.0009) * 300 + 240, groundHeight(240, z % 8600) + 4, z, w, h);
    if (p) i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  // scattered pines / rocks / bushes
  for (const item of scatter(cam.z, cam.z + 4200, 118)) {
    const p = project(cam, item.x, groundHeight(item.x, item.z % 8600), item.z, w, h);
    if (!p || p.x < -40 || p.x > w + 40) continue;
    const s = Math.max(2, 34 * p.s * item.s);
    if (item.kind === "pine") {
      ctx.fillStyle = "#1e4d33";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x - s * 0.34, p.y); ctx.lineTo(p.x + s * 0.34, p.y);
      ctx.fill();
      ctx.fillStyle = "#2c6b45";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s * 0.78); ctx.lineTo(p.x - s * 0.26, p.y - s * 0.18);
      ctx.lineTo(p.x + s * 0.26, p.y - s * 0.18); ctx.fill();
    } else if (item.kind === "rock") {
      ctx.fillStyle = "#6d7a86";
      ctx.beginPath(); ctx.moveTo(p.x - s * 0.4, p.y); ctx.lineTo(p.x, p.y - s * 0.5);
      ctx.lineTo(p.x + s * 0.42, p.y); ctx.fill();
    } else {
      ctx.fillStyle = "#3f7d4e";
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.18, s * 0.3, 0, 7); ctx.fill();
    }
  }

  // landmarks: tower, lake, village houses, airfield
  for (const lm of LANDMARKS) {
    const z = lm.z + Math.floor(cam.z / 8600) * 8600;
    const p = project(cam, lm.x, groundHeight(lm.x, lm.z), z, w, h);
    if (!p || p.dz > 5200) continue;
    const s = Math.max(3, 90 * p.s);
    if (lm.kind === "tower") {
      ctx.fillStyle = "#7a4a34"; ctx.fillRect(p.x - s * 0.08, p.y - s, s * 0.16, s);
      ctx.fillStyle = "#a83c2a";
      ctx.beginPath(); ctx.moveTo(p.x - s * 0.24, p.y - s); ctx.lineTo(p.x, p.y - s * 1.3);
      ctx.lineTo(p.x + s * 0.24, p.y - s); ctx.fill();
    } else if (lm.kind === "lake" || lm.kind === "marsh") {
      ctx.fillStyle = lm.kind === "lake" ? "rgba(64,160,205,0.9)" : "rgba(96,150,130,0.85)";
      ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 2.4, s * 0.5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 2.4, s * 0.5, 0, 0, 7); ctx.stroke();
    } else if (lm.kind === "village") {
      for (let i = 0; i < 6; i++) {
        const hx = p.x + (i - 2.5) * s * 0.55, hy = p.y - (i % 2) * s * 0.16;
        ctx.fillStyle = "#e6dbc4"; ctx.fillRect(hx - s * 0.2, hy - s * 0.34, s * 0.4, s * 0.34);
        ctx.fillStyle = "#9c4a34";
        ctx.beginPath(); ctx.moveTo(hx - s * 0.26, hy - s * 0.34); ctx.lineTo(hx, hy - s * 0.58);
        ctx.lineTo(hx + s * 0.26, hy - s * 0.34); ctx.fill();
      }
    } else if (lm.kind === "airfield") {
      ctx.fillStyle = "#3a3f46";
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.5, p.y + s * 0.4); ctx.lineTo(p.x - s * 0.14, p.y - s * 1.6);
      ctx.lineTo(p.x + s * 0.14, p.y - s * 1.6); ctx.lineTo(p.x + s * 0.5, p.y + s * 0.4);
      ctx.fill();
      ctx.strokeStyle = "#f2f2f2"; ctx.setLineDash([8, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y + s * 0.4); ctx.lineTo(p.x, p.y - s * 1.6); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (p.dz < 2600) {
      ctx.fillStyle = "rgba(10,16,26,0.55)";
      ctx.font = "600 12px system-ui"; ctx.textAlign = "center";
      ctx.fillText(lm.name, p.x, p.y - s * 1.45);
    }
  }

  // thermal columns: translucent rising spirals with birds
  for (const th of THERMALS) {
    const z = th.z + Math.floor(cam.z / 8600) * 8600;
    const p = project(cam, th.x, 420, z, w, h);
    if (!p || p.dz > 4600) continue;
    const s = Math.max(6, 260 * p.s);
    const grad = ctx.createLinearGradient(0, p.y - s, 0, p.y + s);
    grad.addColorStop(0, "rgba(255,214,120,0)");
    grad.addColorStop(0.5, "rgba(255,214,120,0.30)");
    grad.addColorStop(1, "rgba(255,214,120,0.05)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 0.42, s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,230,160,0.8)"; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = p.y + s * 0.7 - ((t * 60 + i * s * 0.5) % (s * 1.4));
      ctx.beginPath(); ctx.ellipse(p.x, yy, s * 0.3, s * 0.09, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = "rgba(20,26,36,0.8)"; ctx.font = "600 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText(th.name, p.x, p.y - s - 6);
  }

  // drifting clouds with soft shadow side
  for (let i = 0; i < 14; i++) {
    const cz = cam.z + ((i * 977 + Math.floor(cam.z / 977) * 977) % 5200);
    const cx = ((i * 613) % 2200) - 1100 + Math.sin(t * 0.05 + i) * 40;
    const p = project(cam, cx, 760 + (i % 4) * 70, cz + 600, w, h);
    if (!p) continue;
    const s = Math.max(8, 190 * p.s);
    ctx.fillStyle = sortie.time === "storm" ? "rgba(70,82,98,0.8)" : "rgba(255,255,255,0.72)";
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.12, 0.36], [0.45, 0.1, 0.4], [0.1, -0.22, 0.38]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.45, 0, 0, 7); ctx.fill();
    }
  }

  // precipitation
  if (sortie.precip === "rain" || sortie.precip === "snow" || sortie.precip === "dust") {
    ctx.strokeStyle = sortie.precip === "snow" ? "rgba(255,255,255,0.8)"
      : sortie.precip === "dust" ? "rgba(214,170,110,0.7)" : "rgba(190,215,240,0.65)";
    ctx.lineWidth = sortie.precip === "snow" ? 3 : 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 149 + t * (sortie.precip === "rain" ? 900 : 160)) % w;
      const y = (i * 211 + t * (sortie.precip === "rain" ? 1400 : 260)) % h;
      ctx.moveTo(x, y); ctx.lineTo(x - (sortie.precip === "rain" ? 7 : 2), y + (sortie.precip === "rain" ? 18 : 5));
    }
    ctx.stroke();
  }
  if (sortie.vis < 0.7) {
    ctx.fillStyle = `rgba(190,205,215,${(0.7 - sortie.vis) * 0.85})`;
    ctx.fillRect(0, 0, w, h);
  }
}

// Baidi-class fighter, rear three-quarter. paint = livery colour.
export function drawFighter(ctx, x, y, s, bank, paint, accent, throttle, t, label) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(bank * 0.55); ctx.scale(s, s);
  // afterburner flames
  for (const ex of [-16, 16]) {
    const fl = 26 + throttle * 44 + Math.sin(t * 42 + ex) * 6;
    const fg = ctx.createLinearGradient(0, 26, 0, 26 + fl);
    fg.addColorStop(0, "rgba(255,240,190,0.95)");
    fg.addColorStop(0.4, "rgba(255,150,60,0.85)");
    fg.addColorStop(1, "rgba(255,80,40,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(ex - 7, 24); ctx.lineTo(ex, 26 + fl); ctx.lineTo(ex + 7, 24); ctx.fill();
  }
  // trapezoidal main wing
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-14, -6); ctx.lineTo(-118, 34); ctx.lineTo(-104, 48); ctx.lineTo(-18, 30);
  ctx.lineTo(18, 30); ctx.lineTo(104, 48); ctx.lineTo(118, 34); ctx.lineTo(14, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(-14, -6); ctx.lineTo(-92, 30); ctx.lineTo(-80, 40); ctx.lineTo(-16, 24);
  ctx.lineTo(16, 24); ctx.lineTo(80, 40); ctx.lineTo(92, 30); ctx.lineTo(14, -6);
  ctx.closePath(); ctx.fill();
  // canted twin tails
  for (const side of [-1, 1]) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(side * 20, 6); ctx.lineTo(side * 44, -38); ctx.lineTo(side * 52, -34);
    ctx.lineTo(side * 34, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.moveTo(side * 24, 4); ctx.lineTo(side * 43, -30); ctx.lineTo(side * 48, -27);
    ctx.lineTo(side * 34, 12); ctx.closePath(); ctx.fill();
  }
  // fuselage with diamond nose shading + DSI bumps
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(0, -86); ctx.lineTo(15, -38); ctx.lineTo(24, 6); ctx.lineTo(20, 34);
  ctx.lineTo(-20, 34); ctx.lineTo(-24, 6); ctx.lineTo(-15, -38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.20)";
  ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(15, -38); ctx.lineTo(10, 20);
  ctx.lineTo(0, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 20, -2, 7, 20, side * 0.2, 0, 7); ctx.fill();
  }
  // internal bay lines
  ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-9, 26); ctx.moveTo(9, 2); ctx.lineTo(9, 26); ctx.stroke();
  // gold canopy
  const cg = ctx.createLinearGradient(0, -66, 0, -30);
  cg.addColorStop(0, "#ffe9a8"); cg.addColorStop(0.55, "#d9a83c"); cg.addColorStop(1, "#8a5f1c");
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.ellipse(0, -48, 9.5, 19, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath(); ctx.ellipse(-3, -56, 3, 8, -0.3, 0, 7); ctx.fill();
  // engine nozzles
  for (const ex of [-16, 16]) {
    ctx.fillStyle = "#1c1f24"; ctx.beginPath(); ctx.arc(ex, 28, 8, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffb35c"; ctx.beginPath(); ctx.arc(ex, 28, 4.2, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (label) {
    ctx.fillStyle = "rgba(10,16,26,0.6)"; ctx.font = "700 12px system-ui"; ctx.textAlign = "center";
    ctx.fillText(label, x, y - 96 * s);
  }
}

export function drawRing(ctx, p, radius, color, t) {
  if (!p) return;
  const r = Math.max(10, radius * p.s * 2.2);
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, r * 0.09);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, t, t + 4.2); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
}
