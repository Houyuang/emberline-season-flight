// aircraft.js — Emberline's own stealth fighter, drawn from lofted
// sections and shaded polygons, plus the cockpit frame.
// Design language (researched, not traced): the newest Chinese
// fighters — Baidi concept and J-35 class — read at a glance by a
// diamond-section nose, DSI intake bumps with no splitter plate,
// trapezoidal swept wings blended into the fuselage, outward-canted
// twin tails, all-moving tailplanes, twin engines and a flat,
// serrated-edge underside. This airframe is an original homage in
// that language: proportions, panel breaks, emblem and paint are
// Emberline's own. Local axes: x right, y up, z toward the nose.

const GREY = "#7d8a99";       // low-vis blue-grey topside
const GREY_DARK = "#55626f";
const GREY_LIGHT = "#a7b4c2";
const BELLY = "#93a1ae";
const DARK = "#23282f";
const CANOPY = "rgba(212,164,72,0.92)"; // gold-tinted coated canopy
const ACCENT = "#d8402e";     // Emberline red accent stripe

// Fuselage stations: [z, halfWidth, centreY, halfHeight]
// Long diamond nose, wide flat mid-body (internal bay), twin-engine
// tail. Length ~17 m, span ~11.5 m — J-35 class proportions.
const STATIONS = [
  [-8.4, 1.55, 0.32, 0.62],
  [-7.2, 1.78, 0.30, 0.78],
  [-5.0, 1.92, 0.26, 0.92],
  [-2.4, 1.98, 0.22, 1.00],
  [0.4, 1.86, 0.22, 1.02],
  [3.0, 1.52, 0.30, 0.94],
  [5.2, 1.08, 0.42, 0.80],
  [7.0, 0.62, 0.46, 0.58],
  [8.3, 0.20, 0.42, 0.30],
  [8.9, 0.02, 0.40, 0.06],
];

// Diamond cross-section: points at top, chine, belly, chine — the
// faceted section that makes a stealth nose read as a stealth nose.
function ringPoint(station, i, sides) {
  const [z, hw, cy, hh] = station;
  const a = (i / sides) * Math.PI * 2 + Math.PI / 2;
  const ca = Math.cos(a), sa = Math.sin(a);
  // Flatten top and belly, sharpen the side chines.
  const x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.72) * hw;
  const y = cy + Math.sign(sa) * Math.pow(Math.abs(sa), 1.25) * hh;
  return [x, y, z];
}

export function drawAircraft(ctx, project, plane, time, paint) {
  const BODY = paint?.body || GREY;
  const BODY_DARK = paint?.dark || GREY_DARK;
  const TRIM = paint?.trim || ACCENT;
  const TOP = paint?.top || GREY_LIGHT;
  const faces = [];
  const cosH = Math.cos(plane.heading), sinH = Math.sin(plane.heading);
  const cosP = Math.cos(plane.pitch), sinP = Math.sin(plane.pitch);
  const cosR = Math.cos(plane.roll), sinR = Math.sin(plane.roll);

  const toWorld = ([lx, ly, lz]) => {
    const rx = lx * cosR - ly * sinR;
    const ry = lx * sinR + ly * cosR;
    const py = ry * cosP + lz * sinP;
    const pz = -ry * sinP + lz * cosP;
    return [
      plane.x + rx * cosH + pz * sinH,
      plane.y + py,
      plane.z - rx * sinH + pz * cosH,
    ];
  };
  const face = (points, color) => {
    const projected = points.map(toWorld).map((w) => project(w[0], w[1], w[2]));
    if (projected.some((p) => !p)) return;
    const depth = projected.reduce((s, p) => s + p.depth, 0) / projected.length;
    faces.push({ projected, color, depth });
  };

  // Fuselage loft, 10 faceted sides: pale spine, grey flanks, flat belly.
  const SIDES = 10;
  for (let s = 0; s < STATIONS.length - 1; s++) {
    for (let i = 0; i < SIDES; i++) {
      const midA = ((i + 0.5) / SIDES) * Math.PI * 2 + Math.PI / 2;
      const up = Math.sin(midA);
      const color = up > 0.55 ? TOP : up < -0.55 ? BELLY : (i % 2 ? BODY : BODY_DARK);
      face([
        ringPoint(STATIONS[s], i, SIDES), ringPoint(STATIONS[s + 1], i, SIDES),
        ringPoint(STATIONS[s + 1], i + 1, SIDES), ringPoint(STATIONS[s], i + 1, SIDES),
      ], color);
    }
  }
  // Chine line running nose to tail — the stealth edge highlight.
  for (const side of [-1, 1]) {
    face([[side * 1.86, 0.30, -6.4], [side * 1.98, 0.26, -2.2],
      [side * 1.52, 0.34, 3.0], [side * 0.66, 0.46, 6.9]], TOP);
    // Red accent cheatline under the chine.
    face([[side * 1.94, -0.02, -5.6], [side * 2.0, -0.04, -1.6],
      [side * 1.62, 0.04, 2.6], [side * 1.9, 0.08, -5.2]], TRIM);
  }
  // Internal bay doors: serrated panel lines on the flat belly.
  for (const side of [-1, 1]) {
    face([[side * 0.18, -0.78, -3.6], [side * 1.25, -0.72, -3.2],
      [side * 1.3, -0.68, 1.4], [side * 0.2, -0.8, 1.8]], BODY_DARK);
  }

  // DSI intakes: the signature bump + dark intake face, both flanks.
  for (const side of [-1, 1]) {
    // Bump (diverterless supersonic intake hump).
    face([[side * 1.55, 0.72, 2.9], [side * 2.14, 0.28, 1.7],
      [side * 2.18, -0.42, 1.5], [side * 1.7, -0.55, 2.8]], TOP);
    face([[side * 2.14, 0.28, 1.7], [side * 2.2, 0.1, -0.6],
      [side * 2.16, -0.5, -0.8], [side * 2.18, -0.42, 1.5]], BODY);
    // Intake mouth, near-black with a pale lip.
    face([[side * 1.62, 0.66, 2.86], [side * 2.1, 0.24, 1.78],
      [side * 2.12, -0.36, 1.62], [side * 1.72, -0.48, 2.72]], DARK);
  }

  // Trapezoidal main wings, blended roots, swept leading edge,
  // trailing edge parallel to it (edge alignment), red tip flash.
  for (const side of [-1, 1]) {
    const rootX = side * 1.35, tipX = side * 5.85;
    const rootY = 0.42, tipY = 0.30;
    face([[rootX, rootY, 1.15], [tipX, tipY, -2.15],
      [tipX, tipY, -4.05], [rootX, rootY, -4.35]], BODY);            // top
    face([[rootX, rootY - 0.17, 1.15], [rootX, rootY - 0.17, -4.35],
      [tipX, tipY - 0.15, -4.05], [tipX, tipY - 0.15, -2.15]], BODY_DARK); // underside
    face([[rootX, rootY, 1.15], [tipX, tipY, -2.15],
      [tipX, tipY - 0.15, -2.15], [rootX, rootY - 0.17, 1.15]], TOP); // leading edge
    // Wing panel break + own emblem: amber chevron, not an insignia copy.
    face([[side * 3.1, rootY + 0.02, -0.7], [side * 4.9, tipY + 0.02, -2.5],
      [side * 4.9, tipY + 0.02, -3.7], [side * 3.1, rootY + 0.02, -3.5]], BODY_DARK);
    face([[side * 3.75, rootY + 0.05, -1.55], [side * 4.55, tipY + 0.05, -2.45],
      [side * 4.3, tipY + 0.05, -2.95], [side * 3.55, rootY + 0.05, -2.15]], TRIM);
    face([[side * 5.35, tipY + 0.01, -2.75], [tipX, tipY + 0.01, -3.05],
      [tipX, tipY + 0.01, -4.05], [side * 5.35, tipY + 0.01, -3.9]], TRIM);
    // Flaperon hint.
    face([[side * 2.2, rootY - 0.02, -4.32], [side * 5.7, tipY - 0.02, -4.08],
      [side * 5.7, tipY - 0.12, -4.62], [side * 2.2, rootY - 0.12, -4.85]], BODY_DARK);
  }

  // Outward-canted twin tails (V-tail pair), all-moving tailplanes.
  for (const side of [-1, 1]) {
    const bx = side * 1.28, tx = side * 2.45; // cant outward going up
    face([[bx, 0.72, -4.7], [tx, 3.05, -6.7], [tx, 3.05, -8.15], [bx, 0.72, -8.2]], BODY);
    face([[bx + side * 0.1, 0.72, -4.7], [bx + side * 0.1, 0.72, -8.2],
      [tx + side * 0.1, 3.05, -8.15], [tx + side * 0.1, 3.05, -6.7]], BODY_DARK);
    // Tail flash + tip cap.
    face([[side * 2.18, 2.45, -6.45], [tx, 3.05, -6.7], [tx, 3.05, -8.15],
      [side * 2.22, 2.45, -8.0]], TRIM);
    // All-moving tailplane, swept, low on the rear fuselage.
    face([[side * 1.15, 0.28, -6.1], [side * 3.9, 0.18, -7.9],
      [side * 3.9, 0.18, -9.05], [side * 1.15, 0.28, -8.55]], BODY);
    face([[side * 1.15, 0.13, -6.1], [side * 1.15, 0.13, -8.55],
      [side * 3.9, 0.04, -9.05], [side * 3.9, 0.04, -7.9]], BODY_DARK);
  }
  // Dorsal spine fairing to the tail.
  face([[-0.42, 1.18, -1.2], [0.42, 1.18, -1.2], [0.3, 1.02, -7.6], [-0.3, 1.02, -7.6]], TOP);

  // Bubble canopy, gold-coated, with frame arch and HUD glass hint.
  face([[-0.72, 1.02, 2.35], [0.72, 1.02, 2.35], [0.58, 1.78, 3.9], [-0.58, 1.78, 3.9]], CANOPY);
  face([[-0.58, 1.78, 3.9], [0.58, 1.78, 3.9], [0.5, 1.12, 5.55], [-0.5, 1.12, 5.55]], CANOPY);
  face([[-0.66, 1.06, 2.3], [-0.58, 1.8, 3.9], [-0.44, 1.8, 3.9], [-0.5, 1.06, 2.3]], DARK);
  face([[0.66, 1.06, 2.3], [0.5, 1.06, 2.3], [0.44, 1.8, 3.9], [0.58, 1.8, 3.9]], DARK);
  face([[-0.3, 1.34, 5.15], [0.3, 1.34, 5.15], [0.26, 1.72, 5.5], [-0.26, 1.72, 5.5]],
    "rgba(140,240,210,0.55)");
  // EOTS-style chin sensor window under the nose.
  face([[-0.34, -0.28, 6.5], [0.34, -0.28, 6.5], [0.26, -0.62, 5.9], [-0.26, -0.62, 5.9]], DARK);

  // Twin engine nozzles: dark petals, glowing cores, afterburner
  // flame that grows with throttle (drawn as faces, painter-sorted).
  const burn = Math.max(0, (plane.throttle || 0) - 0.55) / 0.45;
  for (const side of [-1, 1]) {
    const cx = side * 0.82;
    face([[cx - 0.52, 0.86, -8.35], [cx + 0.52, 0.86, -8.35],
      [cx + 0.46, -0.2, -8.5], [cx - 0.46, -0.2, -8.5]], DARK);
    face([[cx - 0.34, 0.66, -8.52], [cx + 0.34, 0.66, -8.52],
      [cx + 0.3, 0.0, -8.58], [cx - 0.3, 0.0, -8.58]],
      burn > 0.05 ? "#ffb35c" : "#5a3a30");
    if (burn > 0.05) {
      const len = 2.2 + burn * 4.6 + Math.sin(time * 31 + side) * 0.35;
      face([[cx - 0.3, 0.62, -8.55], [cx + 0.3, 0.62, -8.55],
        [cx, 0.3, -8.55 - len]], "rgba(255,150,60,0.75)");
      face([[cx - 0.17, 0.52, -8.55], [cx + 0.17, 0.52, -8.55],
        [cx, 0.3, -8.55 - len * 0.62]], "rgba(190,225,255,0.85)");
    }
  }
  // Retracted gear doors (clean stealth underside) + arrestor hook hint.
  face([[-0.5, -0.8, 4.6], [0.5, -0.8, 4.6], [0.42, -0.76, 3.2], [-0.42, -0.76, 3.2]], BODY_DARK);

  faces.sort((a, b) => b.depth - a.depth);
  for (const f of faces) {
    ctx.beginPath();
    ctx.moveTo(f.projected[0].x, f.projected[0].y);
    for (let i = 1; i < f.projected.length; i++) ctx.lineTo(f.projected[i].x, f.projected[i].y);
    ctx.closePath();
    ctx.fillStyle = f.color;
    ctx.fill();
  }

  // Formation / nav lights: red left, green right, white tail strobe.
  const blink = Math.sin(time * 5.2) > 0.25;
  const lights = [
    { at: [-5.85, 0.34, -3.1], color: "#ff4438" },
    { at: [5.85, 0.34, -3.1], color: "#38e07a" },
    { at: [0, 0.95, -8.55], color: "#ffffff" },
  ];
  for (const light of lights) {
    const w = toWorld(light.at);
    const p = project(w[0], w[1], w[2]);
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, blink ? 4.2 : 2.4, 0, Math.PI * 2);
    ctx.fillStyle = light.color;
    ctx.globalAlpha = blink ? 0.95 : 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// Inside view: long diamond nose ahead, canopy arches, HUD combiner
// glass. Gauges themselves are drawn by hud.js.
export function drawCockpitFrame(ctx, W, H, plane, time) {
  // Fighter nose: narrow, faceted, low in the frame.
  const nose = ctx.createLinearGradient(0, H * 0.7, 0, H);
  nose.addColorStop(0, "#8b99a8");
  nose.addColorStop(1, "#4d5966");
  ctx.beginPath();
  ctx.moveTo(W * 0.415, H);
  ctx.lineTo(W * 0.468, H * 0.735);
  ctx.lineTo(W * 0.5, H * 0.705);
  ctx.lineTo(W * 0.532, H * 0.735);
  ctx.lineTo(W * 0.585, H);
  ctx.closePath();
  ctx.fillStyle = nose;
  ctx.fill();
  // Chine highlight lines converging to the tip.
  ctx.strokeStyle = "rgba(230,238,246,0.55)";
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W * (0.5 + s * 0.085), H);
    ctx.lineTo(W * (0.5 + s * 0.018), H * 0.72);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(216,64,46,0.9)";
  ctx.fillRect(W * 0.496, H * 0.76, W * 0.008, H * 0.24);

  // HUD combiner glass with a faint reticle.
  ctx.fillStyle = "rgba(120,230,205,0.10)";
  ctx.strokeStyle = "rgba(140,240,215,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(W * 0.445, H * 0.3, W * 0.11, H * 0.17, 10);
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "rgba(140,240,215,0.75)";
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.385, H * 0.035, 0, Math.PI * 2);
  ctx.moveTo(W / 2 - H * 0.06, H * 0.385);
  ctx.lineTo(W / 2 + H * 0.06, H * 0.385);
  ctx.stroke();

  // Canopy arches and header rail.
  ctx.fillStyle = "#1c2026";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.045, 0); ctx.lineTo(W * 0.13, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W * 0.955, 0); ctx.lineTo(W * 0.87, H); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, H * 0.04);

  // Coaming lip above the panel.
  ctx.beginPath();
  ctx.moveTo(W * 0.1, H);
  ctx.quadraticCurveTo(W * 0.5, H * 0.82, W * 0.9, H);
  ctx.closePath();
  ctx.fillStyle = "#171a20";
  ctx.fill();
  void plane; void time;
}
