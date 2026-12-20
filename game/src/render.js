// render.js — a painterly pseudo-3D valley on Canvas 2D. The camera
// rides behind the plane, rolls only part-way with the bank, and the
// world is drawn back-to-front: sky, sun/moon, aurora, ridge layers,
// valley floor with the river and strips, projected landmarks and
// objectives, Pip on the right wing, then your own aircraft large.

import { clamp, lerp, seeded } from "./data.js";
import { LANDMARKS, groundHeight, skyAt, sunSpot } from "./world.js";

const STARS = (() => { const r = seeded(4242);
  return Array.from({ length: 170 }, () => ({ x: r(), y: r() * 0.55, s: 0.6 + r() * 1.7, tw: r() * 6.3 })); })();
const PINES = (() => { const r = seeded(777);
  return Array.from({ length: 260 }, () => ({ x: (r() * 2 - 1) * 1500, z: r() * 6600 - 400, s: 0.7 + r() * 0.9 })); })();

// Project a world point into screen space relative to the flight state.
export function project(f, wx, wy, wz, w, h) {
  const dx = wx - f.x, dz = wz - f.z;
  const sin = Math.sin(-f.heading), cos = Math.cos(-f.heading);
  const rx = dx * cos - dz * sin;      // right of nose
  const rz = dx * sin + dz * cos;      // ahead of nose
  if (rz < 6) return null;
  const focal = h * 1.15;
  const horizon = h * 0.46 + f.pitch * h * 0.55;
  return {
    x: w / 2 + (rx / rz) * focal,
    y: horizon - ((wy - f.y) / rz) * focal,
    scale: focal / rz, dist: Math.hypot(dx, dz), ahead: rz,
  };
}

function ridge(ctx, w, horizon, amp, colour, seed, shift, snow) {
  const r = seeded(seed);
  const peaks = Array.from({ length: 26 }, () => 0.35 + r() * 0.95);
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(-40, horizon + 4);
  for (let i = 0; i <= 25; i++) {
    const x = -40 + (i / 25) * (w + 80) + Math.sin(shift + i) * 6;
    const y = horizon - peaks[i] * amp;
    ctx.lineTo(x, y);
    if (snow && peaks[i] > 0.82) { // snow cap dab
      ctx.moveTo(x - 16, y + 20); ctx.lineTo(x, y); ctx.lineTo(x + 16, y + 20);
      ctx.moveTo(x, y);
    }
  }
  ctx.lineTo(w + 40, horizon + 4); ctx.closePath(); ctx.fill();
}

export function drawScene(ctx, w, h, f, sortie, opts = {}) {
  const sky = skyAt(sortie.hour, sortie.weather);
  const horizon = h * 0.46 + f.pitch * h * 0.55;
  const grad = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  grad.addColorStop(0, sky.top); grad.addColorStop(0.62, sky.mid); grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, horizon + 2);

  if (sky.night || sortie.weather === "aurora") {
    for (const s of STARS) {
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(performance.now() / 700 + s.tw);
      ctx.fillStyle = "#e8eeff";
      ctx.fillRect(s.x * w, s.y * h, s.s, s.s);
    }
    ctx.globalAlpha = 1;
  }
  if (sortie.weather === "aurora") drawAurora(ctx, w, h);
  const spot = sunSpot(sortie.hour);
  const sx = spot.x * w, sy = spot.y * h * 0.8;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
  glow.addColorStop(0, sky.sun); glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = sky.night ? 0.5 : 0.85; ctx.fillStyle = glow;
  ctx.fillRect(sx - 160, sy - 160, 320, 320); ctx.globalAlpha = 1;
  ctx.fillStyle = spot.moon ? "#e6ecf7" : "#fff6dd";
  ctx.beginPath(); ctx.arc(sx, sy, spot.moon ? 21 : 27, 0, Math.PI * 2); ctx.fill();
  if (spot.moon) { ctx.fillStyle = sky.mid; ctx.beginPath(); ctx.arc(sx + 10, sy - 5, 18, 0, Math.PI * 2); ctx.fill(); }

  const shift = -f.heading * 90;
  ridge(ctx, w, horizon, h * 0.34, shade("#5d7396", sky.light), 11, shift * 0.4, true);
  ridge(ctx, w, horizon, h * 0.24, shade("#47604f", sky.light), 23, shift * 0.7, false);
  ridge(ctx, w, horizon, h * 0.15, shade("#33503c", sky.light), 37, shift, false);

  drawFloor(ctx, w, h, f, sky, horizon, sortie);
  drawLandmarks(ctx, w, h, f, sky, opts);
  if (opts.objective) drawObjective(ctx, w, h, f, opts.objective);
  if (opts.event) drawEvent(ctx, w, h, f, opts.event);
  if (f.crate) drawCrate(ctx, w, h, f);
  if (sortie.weather === "storm" || sortie.weather === "front") drawRain(ctx, w, h, f);
  if (sortie.weather === "snow") drawSnow(ctx, w, h);
}

function shade(hex, light) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const k = 0.35 + light * 0.75;
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}

function drawFloor(ctx, w, h, f, sky, horizon, sortie) {
  const snowy = sortie.weather === "snow";
  const grad = ctx.createLinearGradient(0, horizon, 0, h);
  grad.addColorStop(0, shade(snowy ? "#cfd9de" : "#6d8a52", sky.light));
  grad.addColorStop(1, shade(snowy ? "#e9eff2" : "#39512e", sky.light));
  ctx.fillStyle = grad; ctx.fillRect(0, horizon, w, h - horizon);
  // Perspective field stripes streaming past sell the speed.
  ctx.strokeStyle = "rgba(255,255,255,0.10)"; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const t = ((i / 12 + (f.z % 420) / 420 / 12) % 1);
    const y = horizon + Math.pow(t, 1.9) * (h - horizon);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  // The river: a bright ribbon down the valley centre-left.
  ctx.strokeStyle = sky.night ? "rgba(140,170,230,0.5)" : "rgba(120,190,225,0.65)";
  ctx.lineWidth = 7; ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const wz = f.z + 200 + i * 420;
    const p = project(f, -300 + Math.sin(wz * 0.0012) * 130, groundHeight(-300, wz) + 1, wz, w, h);
    if (!p) continue;
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // Pines as dark triangles, nearer ones bigger.
  ctx.fillStyle = shade("#22402c", sky.light);
  for (const pine of PINES) {
    if (pine.z < f.z - 60 || pine.z > f.z + 2600) continue;
    const p = project(f, pine.x, groundHeight(pine.x, pine.z), pine.z, w, h);
    if (!p || p.x < -30 || p.x > w + 30) continue;
    const s = clamp(p.scale * 13 * pine.s, 1.5, 64);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x - s * 0.34, p.y); ctx.lineTo(p.x + s * 0.34, p.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawLandmarks(ctx, w, h, f, sky, opts) {
  const sorted = [...LANDMARKS].sort((a, b) =>
    Math.hypot(b.x - f.x, b.z - f.z) - Math.hypot(a.x - f.x, a.z - f.z));
  for (const lm of sorted) {
    const gy = groundHeight(lm.x, lm.z);
    const p = project(f, lm.x, gy, lm.z, w, h);
    if (!p || p.dist > 4200) continue;
    const s = clamp(p.scale, 0.02, 3.2);
    ctx.save(); ctx.translate(p.x, p.y);
    if (lm.kind === "strip") drawStrip(ctx, s, sky);
    else if (lm.kind === "camp") drawCamp(ctx, s);
    else if (lm.kind === "tower") drawTower(ctx, s, sky);
    else if (lm.kind === "lake") {
      ctx.fillStyle = sky.night ? "#33507e" : "#5d97c4";
      ctx.beginPath(); ctx.ellipse(0, 0, 210 * s, 34 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath(); ctx.ellipse(-40 * s, -6 * s, 90 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
    } else if (lm.kind === "village") {
      for (let i = 0; i < 7; i++) {
        const hx = (i - 3) * 34 * s, hh = (16 + (i % 3) * 7) * s;
        ctx.fillStyle = shade("#8a6a4e", sky.light); ctx.fillRect(hx - 13 * s, -hh, 26 * s, hh);
        ctx.fillStyle = shade("#5d3b2a", sky.light);
        ctx.beginPath(); ctx.moveTo(hx - 16 * s, -hh); ctx.lineTo(hx, -hh - 12 * s);
        ctx.lineTo(hx + 16 * s, -hh); ctx.closePath(); ctx.fill();
        if (sky.night) { ctx.fillStyle = "#ffd98a"; ctx.fillRect(hx - 3 * s, -hh + 6 * s, 6 * s, 6 * s); }
      }
    } else if (lm.kind === "saddle") {
      ctx.fillStyle = shade("#7a7f72", sky.light);
      ctx.beginPath(); ctx.moveTo(-90 * s, 0); ctx.lineTo(0, -52 * s); ctx.lineTo(90 * s, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (p.dist < 1900 && lm.kind !== "ring" && opts.labels !== false) {
      ctx.font = "600 12px 'Avenir Next', sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "rgba(10,14,24,0.55)";
      const tw = ctx.measureText(lm.name).width + 14;
      ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - 58 * s - 22, tw, 18, 9); ctx.fill();
      ctx.fillStyle = "#f2f5fb"; ctx.fillText(lm.name, p.x, p.y - 58 * s - 9);
    }
  }
}

function drawStrip(ctx, s, sky) {
  ctx.fillStyle = "#4c4f55";
  ctx.beginPath();
  ctx.moveTo(-34 * s, 6 * s); ctx.lineTo(34 * s, 6 * s);
  ctx.lineTo(13 * s, -190 * s); ctx.lineTo(-13 * s, -190 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8e4d8";
  for (let i = 0; i < 5; i++) ctx.fillRect(-2.2 * s, (-18 - i * 38) * s, 4.4 * s, 20 * s);
  for (let i = 0; i < 4; i++) ctx.fillRect((-26 + i * 15) * s, -8 * s, 8 * s, 12 * s); // threshold bars
  if (sky.night) {
    ctx.fillStyle = "#ffd98a";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.arc(-36 * s, (-i * 36) * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(36 * s, (-i * 36) * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCamp(ctx, s) {
  ctx.setLineDash([8 * s, 7 * s]); ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.ellipse(0, 0, 92 * s, 24 * s, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (const [tx, col] of [[-46, "#d96f32"], [0, "#c93a2e"], [48, "#e0a51f"]]) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo((tx - 24) * s, 0); ctx.lineTo(tx * s, -30 * s);
    ctx.lineTo((tx + 24) * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.moveTo((tx - 8) * s, 0); ctx.lineTo(tx * s, -18 * s);
    ctx.lineTo((tx + 8) * s, 0); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#ffb35c"; // campfire
  ctx.beginPath(); ctx.arc(0, -4 * s, 6 * s + Math.sin(performance.now() / 130) * 1.4 * s, 0, Math.PI * 2); ctx.fill();
}

function drawTower(ctx, s, sky) {
  ctx.strokeStyle = shade("#5d4630", sky.light); ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(-20 * s, 0); ctx.lineTo(-9 * s, -120 * s);
  ctx.moveTo(20 * s, 0); ctx.lineTo(9 * s, -120 * s);
  ctx.moveTo(-16 * s, -42 * s); ctx.lineTo(16 * s, -78 * s);
  ctx.moveTo(16 * s, -42 * s); ctx.lineTo(-16 * s, -78 * s);
  ctx.stroke();
  ctx.fillStyle = shade("#7a5636", sky.light);
  ctx.fillRect(-24 * s, -152 * s, 48 * s, 34 * s);
  ctx.fillStyle = "#ffd98a"; ctx.fillRect(-17 * s, -146 * s, 34 * s, 16 * s);
  ctx.fillStyle = shade("#4a3421", sky.light);
  ctx.beginPath(); ctx.moveTo(-30 * s, -152 * s); ctx.lineTo(0, -176 * s);
  ctx.lineTo(30 * s, -152 * s); ctx.closePath(); ctx.fill();
}

function drawObjective(ctx, w, h, f, obj) {
  const p = project(f, obj.x, obj.y, obj.z, w, h);
  if (!p) return;
  const pulse = 1 + Math.sin(performance.now() / 260) * 0.06;
  if (obj.kind === "ring" || obj.kind === "gate") {
    const r = clamp(46 * p.scale, 12, 240) * pulse;
    ctx.lineWidth = clamp(7 * p.scale, 3, 18);
    ctx.strokeStyle = "#ffb02e";
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,240,200,0.85)"; ctx.lineWidth *= 0.4;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) { // chevrons point the way through
      const a = (i / 8) * Math.PI * 2 + performance.now() / 900;
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, clamp(4 * p.scale, 2, 9), 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Beacon pillar for drop / photo / land targets.
    const grad = ctx.createLinearGradient(0, p.y - 320, 0, p.y);
    grad.addColorStop(0, "rgba(255,209,102,0)"); grad.addColorStop(1, "rgba(255,209,102,0.55)");
    ctx.fillStyle = grad;
    ctx.fillRect(p.x - clamp(10 * p.scale, 3, 26), p.y - 320, clamp(20 * p.scale, 6, 52), 320);
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(p.x, p.y - 14, 7 * pulse, 0, Math.PI * 2); ctx.fill();
  }
}

function drawEvent(ctx, w, h, f, ev) {
  const p = project(f, ev.x, groundHeight(ev.x, ev.z), ev.z, w, h);
  if (!p) return;
  const s = clamp(p.scale, 0.05, 2.4);
  if (ev.kind === "wildfire") {
    for (let i = 0; i < 9; i++) {
      const fx = p.x + Math.sin(i * 2.4 + performance.now() / 300) * 26 * s;
      const fy = p.y - (i * 13 + (performance.now() / 22 + i * 31) % 26) * s;
      ctx.fillStyle = i % 2 ? "rgba(255,120,40,0.85)" : "rgba(255,190,70,0.9)";
      ctx.beginPath(); ctx.arc(fx, fy, (13 - i) * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "rgba(70,66,70,0.5)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 150 * s, 34 * s, 52 * s, 0.3, 0, Math.PI * 2); ctx.fill();
  } else {
    // Flare Pip dropped to mark the spot.
    ctx.strokeStyle = "#ff5d8f"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y - 20 * s, (16 + Math.sin(performance.now() / 200) * 5) * s, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ff5d8f";
    ctx.beginPath(); ctx.arc(p.x, p.y - 20 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCrate(ctx, w, h, f) {
  const c = f.crate;
  const p = project(f, c.x, c.y, c.z, w, h);
  if (!p) return;
  const s = clamp(p.scale, 0.05, 2);
  ctx.fillStyle = "#e8e4d8";
  ctx.beginPath(); ctx.arc(p.x, p.y - 16 * s, 20 * s, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "rgba(40,36,30,0.7)"; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(p.x - 20 * s, p.y - 16 * s); ctx.lineTo(p.x, p.y);
  ctx.moveTo(p.x + 20 * s, p.y - 16 * s); ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.fillStyle = "#a4713a"; ctx.fillRect(p.x - 9 * s, p.y, 18 * s, 14 * s);
  ctx.fillStyle = "#c93a2e"; ctx.fillRect(p.x - 2 * s, p.y + 2 * s, 4 * s, 10 * s);
  ctx.fillRect(p.x - 6 * s, p.y + 5 * s, 12 * s, 4 * s);
}

function drawRain(ctx, w, h, f) {
  ctx.strokeStyle = "rgba(200,220,240,0.4)"; ctx.lineWidth = 1.6;
  const t = performance.now() / 9;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = (i * 137 + t * 0.7) % (w + 60) - 30;
    const y = (i * 211 + t * 2.6) % h;
    ctx.moveTo(x, y); ctx.lineTo(x - 7 - f.speed * 0.14, y + 22);
  }
  ctx.stroke();
}
function drawSnow(ctx, w, h) {
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  const t = performance.now() / 26;
  for (let i = 0; i < 130; i++) {
    const x = (i * 173 + Math.sin(t / 9 + i) * 26 + t) % w;
    const y = (i * 149 + t * 2.2) % h;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
}
function drawAurora(ctx, w, h) {
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 26) {
      const y = h * (0.1 + band * 0.07) + Math.sin(x / 190 + performance.now() / 1600 + band) * 30;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ["rgba(90,255,180,0.34)", "rgba(90,200,255,0.26)", "rgba(200,120,255,0.2)"][band];
    ctx.lineWidth = 34 - band * 8; ctx.lineCap = "round"; ctx.stroke();
  }
}

// The aircraft, drawn from behind-above: fuselage, high wing with
// rescue crosses, tail, struts, gear spats, blurred prop disc, nav
// lights. Bank tilts it; pitch foreshortens it. Pip reuses it smaller.
export function drawPlane(ctx, x, y, size, bank, pitch, livery, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank * 0.92);
  const s = size / 100;
  const squash = 1 - Math.abs(pitch) * 0.35;
  ctx.scale(s, s * squash);

  ctx.fillStyle = "rgba(20,26,40,0.28)"; // soft shadow blob below
  ctx.beginPath(); ctx.ellipse(0, 58, 92, 15, 0, 0, Math.PI * 2); ctx.fill();

  // Tailplane + fin
  ctx.fillStyle = livery.accent;
  ctx.beginPath(); ctx.moveTo(-52, 34); ctx.lineTo(52, 34); ctx.lineTo(38, 46); ctx.lineTo(-38, 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = livery.body;
  ctx.beginPath(); ctx.moveTo(-4, 40); ctx.lineTo(0, 2); ctx.lineTo(9, 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = livery.trim; ctx.fillRect(-2.5, 12, 5, 16);

  // Fuselage
  const bodyGrad = ctx.createLinearGradient(-24, 0, 24, 0);
  bodyGrad.addColorStop(0, livery.accent); bodyGrad.addColorStop(0.5, livery.body);
  bodyGrad.addColorStop(1, livery.accent);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(23, -52, 25, -8, 17, 34);
  ctx.bezierCurveTo(12, 50, -12, 50, -17, 34);
  ctx.bezierCurveTo(-25, -8, -23, -52, 0, -64);
  ctx.fill();
  ctx.fillStyle = livery.trim; // cheatline
  ctx.fillRect(-19, 6, 38, 6);

  // Canopy glass
  const glass = ctx.createLinearGradient(0, -46, 0, -8);
  glass.addColorStop(0, "#bfe2f2"); glass.addColorStop(1, "#33506e");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -26, 14.5, 21, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath(); ctx.ellipse(-5, -34, 4.5, 10, -0.4, 0, Math.PI * 2); ctx.fill();

  // Main wing (high wing, slight dihedral via bank already applied)
  const wingY = -16 + Math.sin(bank) * 4;
  ctx.fillStyle = livery.body;
  ctx.beginPath();
  ctx.moveTo(-118, wingY + 9); ctx.lineTo(-30, wingY - 7); ctx.lineTo(30, wingY - 7);
  ctx.lineTo(118, wingY + 9); ctx.lineTo(112, wingY + 22); ctx.lineTo(-112, wingY + 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = livery.trim;
  ctx.fillRect(-118, wingY + 9, 236, 4.5);
  // Rescue crosses on both wings
  for (const cx of [-78, 78]) {
    ctx.fillStyle = "#f6f1e6";
    ctx.beginPath(); ctx.arc(cx, wingY + 7, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c93a2e";
    ctx.fillRect(cx - 3, wingY - 2, 6, 18); ctx.fillRect(cx - 9, wingY + 4, 18, 6);
  }
  // Struts + gear spats
  ctx.strokeStyle = "rgba(30,30,36,0.8)"; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-14, 26); ctx.lineTo(-58, wingY + 18);
  ctx.moveTo(14, 26); ctx.lineTo(58, wingY + 18);
  ctx.stroke();
  ctx.fillStyle = livery.accent;
  for (const gx of [-21, 21]) {
    ctx.beginPath(); ctx.ellipse(gx, 44, 8, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#191b20";
    ctx.beginPath(); ctx.ellipse(gx, 55, 6.4, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = livery.accent;
  }
  // Propeller disc + spinner, blur strength follows throttle
  const blur = opts.throttle ?? 0.6;
  ctx.fillStyle = `rgba(240,244,250,${0.1 + blur * 0.16})`;
  ctx.beginPath(); ctx.ellipse(0, -63, 47, 10.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(30,32,40,${0.25 + blur * 0.3})`; ctx.lineWidth = 3;
  const a = performance.now() / (14 - blur * 9);
  ctx.beginPath();
  ctx.moveTo(Math.cos(a) * -45, -63 + Math.sin(a) * 9);
  ctx.lineTo(Math.cos(a) * 45, -63 - Math.sin(a) * 9);
  ctx.stroke();
  ctx.fillStyle = livery.trim;
  ctx.beginPath(); ctx.arc(0, -63, 6.5, 0, Math.PI * 2); ctx.fill();
  // Nav lights: red left, green right, strobe tail
  ctx.fillStyle = "#ff4b4b"; ctx.beginPath(); ctx.arc(-117, wingY + 13, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3dff7a"; ctx.beginPath(); ctx.arc(117, wingY + 13, 4, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(performance.now() / 240) > 0.82) {
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, 47, 4.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (opts.label) {
    ctx.font = "700 13px 'Avenir Next', sans-serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(10,14,24,0.6)";
    const tw = ctx.measureText(opts.label).width + 16;
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - size * 0.92, tw, 20, 10); ctx.fill();
    ctx.fillStyle = "#bff3ec"; ctx.fillText(opts.label, x, y - size * 0.92 + 14);
  }
}

export { lerp };
