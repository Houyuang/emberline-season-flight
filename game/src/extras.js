// extras.js — differentiators champions rarely ship: AI wingman,
// dynamic rescue events, daily-challenge seed, custom liveries,
// flight replay and a photo mode. Pure logic is node-testable;
// drawing is plain Canvas 2D overlays in the game's own style.

// Deterministic RNG (mulberry32) so a daily seed flies the same for everyone.
export function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dailySeed(date = new Date()) {
  const s = `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
  let h = 2166136261;
  for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return { label: s, seed: h >>> 0 };
}

export const LIVERIES = [
  { name: "Baidi Grey", body: "#7d8a99", trim: "#d8402e" },
  { name: "Yunlong Teal-Grey", body: "#5f7d84", trim: "#ffb340" },
  { name: "Aurora Violet", body: "#5b3a8e", trim: "#ffd98a" },
  { name: "Strike Amber", body: "#8a7a5c", trim: "#26303a" },
  { name: "Night Mail Black", body: "#23272e", trim: "#c8d4e0" },
  { name: "Pinewatch Green", body: "#2e6b3e", trim: "#f0e6cc" },
];

// AI wingman "Pip": holds formation off your right wing, calls traffic
// and weather on the radio, and drops a marker flare on dynamic events.
export class Wingman {
  constructor() { this.name = "Pip"; this.call = ""; this.callUntil = 0; this.flares = 0; }
  update(plane, now, event) {
    // Formation slot: 22m right, 27m ahead, 5m up — inside the chase
    // camera's frame so Pip is a visible aircraft, not just a voice.
    const sin = Math.sin(plane.heading), cos = Math.cos(plane.heading);
    const tx = plane.x + cos * 22 + sin * 27, tz = plane.z - sin * 22 + cos * 27;
    if (this.x === undefined) { this.x = tx; this.z = tz; this.y = plane.y + 4; }
    const k = 0.045;
    this.x += (tx - this.x) * k; this.z += (tz - this.z) * k;
    this.y += (plane.y + 5 - this.y) * k;
    this.heading = plane.heading; this.roll = plane.roll * 0.85; this.pitch = plane.pitch;
    if (event && event.active && !event.flared) {
      event.flared = true; this.flares++;
      this.say(`Pip: marking the ${event.kind} with a flare — follow it in`, now);
    } else if (plane.roll > 0.55 && now > this.callUntil) {
      this.say("Pip: steep bank, watching your tail", now);
    } else if (plane.fuel < 25 && now > this.callUntil) {
      this.say("Pip: you're low on fuel, strip is east", now);
    }
  }
  say(text, now) { this.call = text; this.callUntil = now + 4.5; }
}

// Dynamic events: seeded schedule of wildfire / rescue-call / lost-hiker
// diversions mid-sortie. Answer inside the window for bonus + medal progress.
export class DynamicEvents {
  constructor(seed) {
    const rng = seededRng(seed);
    const kinds = ["wildfire", "rescue call", "lost hiker", "flare sighting"];
    const places = ["Pinewatch Ridge", "Lake Sorrow shore", "Heron Marsh", "Gale Saddle", "Northlight Field"];
    this.schedule = [0, 1, 2].map((i) => ({
      at: 35 + i * 70 + Math.floor(rng() * 30),
      kind: kinds[Math.floor(rng() * kinds.length)],
      place: places[Math.floor(rng() * places.length)],
      window: 45, bonus: 250 + Math.floor(rng() * 4) * 50,
      active: false, done: false, flared: false,
    }));
    this.answered = 0; this.bonusEarned = 0;
  }
  update(now, planeNear) {
    for (const e of this.schedule) {
      if (!e.done && !e.active && now >= e.at) e.active = true;
      if (e.active && now > e.at + e.window) { e.active = false; e.done = true; e.missed = true; }
      if (e.active && planeNear) { e.active = false; e.done = true; this.answered++; this.bonusEarned += e.bonus; return e; }
    }
    return null;
  }
  get active() { return this.schedule.find((e) => e.active) || null; }
}

// Replay: ring buffer of flight states; ghost path + best-moment card.
export class Replay {
  constructor(cap = 3600) { this.cap = cap; this.frames = []; this.best = null; }
  record(plane, now) {
    if (this.frames.length && now - this.frames[this.frames.length - 1].t < 0.25) return;
    this.frames.push({ t: now, x: plane.x, y: plane.y, z: plane.z, h: plane.heading, s: plane.speed });
    if (this.frames.length > this.cap) this.frames.shift();
    if (!this.best || plane.speed > this.best.s) this.best = this.frames[this.frames.length - 1];
  }
  summary() {
    if (this.frames.length < 2) return null;
    const f = this.frames;
    let dist = 0;
    for (let i = 1; i < f.length; i++) dist += Math.hypot(f[i].x - f[i - 1].x, f[i].z - f[i - 1].z);
    return { seconds: Math.round(f[f.length - 1].t - f[0].t), km: (dist / 1000).toFixed(1),
      topSpeed: Math.round(this.best.s * 3.6), frames: f.length };
  }
}


// --- v10 surpass layer: live rival race + thermal lift columns ---
// Six named thermals on the valley route. Flying through a column
// gives real free lift (m/s, strongest at the core) and saves fuel:
// the climb is free, so throttle can come back while you ride it.
export const THERMALS = [
  { name: "Kestrel Thermal", x: 260, z: 1900, radius: 190, lift: 6.5 },
  { name: "Lake Sorrow Thermal", x: -520, z: 3600, radius: 220, lift: 7.5 },
  { name: "Pinewatch Thermal", x: 640, z: 5000, radius: 180, lift: 8.5 },
  { name: "Camp Thermal", x: -380, z: 6400, radius: 200, lift: 7.0 },
  { name: "Fire-Tower Thermal", x: 760, z: 7700, radius: 185, lift: 9.0 },
  { name: "Ember Pass Thermal", x: 300, z: 9300, radius: 210, lift: 8.0 },
];
export function thermalAt(plane) {
  if (!plane.airborne) return null;
  let best = null;
  for (const th of THERMALS) {
    const d = Math.hypot(plane.x - th.x, plane.z - th.z);
    if (d < th.radius) {
      const lift = th.lift * (1 - d / th.radius) + 1.5;
      if (!best || lift > best.lift) best = { ...th, lift, dist: d };
    }
  }
  return best;
}
// Live rival "Mara Voss": flies the same sortie route at par pace as a
// visible ghost aircraft. Split = seconds ahead (+) / behind (-) her
// at your current route progress; beating her split pays pace bonus.
export class Rival {
  constructor() { this.name = "Mara Voss"; this.reset(1, 300); }
  reset(sortieNo, par) {
    this.sortieNo = sortieNo; this.par = par || 300; this.t = 0;
    this.x = -60; this.y = 240; this.z = 200; this.heading = 0;
    this.roll = 0.18; this.pitch = 0.04; this.speed = 52; this.finished = false;
  }
  update(dt, route, plane) {
    if (this.finished || !route || !route.length) return;
    this.t += dt;
    const total = route.length;
    const prog = Math.min(1, this.t / this.par);
    const seg = Math.min(total - 1, Math.floor(prog * total));
    const frac = prog * total - seg;
    const a = seg === 0 ? { x: -60, y: 240, z: 200 } : route[seg - 1];
    const b = route[seg];
    const tx = a.x + (b.x - a.x) * frac, ty = (b.y || 300) + 26, tz = a.z + (b.z - a.z) * frac;
    const k = Math.min(1, dt * 1.6);
    this.heading = Math.atan2(tx - this.x, tz - this.z);
    this.x += (tx - this.x) * k; this.y += (ty - this.y) * k; this.z += (tz - this.z) * k;
    this.roll = Math.sin(this.t * 0.7) * 0.28;
    if (prog >= 1) this.finished = true;
    // Split at equal route progress: rival clock vs your clock is
    // approximated by z-progress along the valley (route runs north).
    this.split = Math.round((plane.z - this.z) / Math.max(plane.speed, 30));
  }
}

export class Extras {
  constructor() {
    const d = dailySeed();
    this.daily = d;
    this.wingman = new Wingman();
    this.events = new DynamicEvents(d.seed);
    this.replay = new Replay();
    this.rival = new Rival();
    this.thermal = null; this.thermalTime = 0;
    this.livery = 0; this.photoMode = false; this.photoFilter = 0;
  }
  cycleLivery() { this.livery = (this.livery + 1) % LIVERIES.length; return LIVERIES[this.livery]; }
  get paint() { return LIVERIES[this.livery]; }
}

const FILTERS = ["none", "dawn gold", "mono", "aurora"];
export function drawExtrasHud(ctx, w, h, extras, now) {
  const ev = extras.events.active;
  ctx.save();
  ctx.font = "600 15px system-ui, sans-serif"; ctx.textAlign = "center";
  if (ev) {
    const left = Math.max(0, Math.ceil(ev.at + ev.window - now));
    ctx.fillStyle = "rgba(90,20,10,0.82)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 270, 54, 540, 34, 8); ctx.fill();
    ctx.fillStyle = "#ffd9a8";
    ctx.fillText(`⚠ ${ev.kind.toUpperCase()} — ${ev.place} · +${ev.bonus}c · ${left}s to answer`, w / 2, 76);
  }
  // Live rival split + thermal lift readout (top-left race card).
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(24,10,34,0.80)";
  ctx.beginPath(); ctx.roundRect(18, 154, 330, extras.thermal ? 62 : 36, 9); ctx.fill();
  ctx.fillStyle = "#ffb3e2"; ctx.font = "700 15px system-ui, sans-serif";
  const split = extras.rival.split || 0;
  ctx.fillText(`🏁 RIVAL Mara Voss — ${split >= 0 ? "you +" + split + "s ahead" : "you " + split + "s behind"}`, 32, 178);
  if (extras.thermal) {
    ctx.fillStyle = "#ffe28a";
    ctx.fillText(`♨ ${extras.thermal.name} +${extras.thermal.lift.toFixed(1)} m/s FREE LIFT`, 32, 202);
  }
  ctx.textAlign = "center";
  if (extras.wingman.call && now < extras.wingman.callUntil) {
    ctx.fillStyle = "rgba(16,28,40,0.78)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 270, h - 212, 540, 30, 8); ctx.fill();
    ctx.fillStyle = "#bfe0ff"; ctx.font = "500 14px system-ui, sans-serif";
    ctx.fillText(`📻 ${extras.wingman.call}`, w / 2, h - 192);
  }
  ctx.restore();
}

export function drawPhotoMode(ctx, w, h, extras) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2;
  const m = 46, L = 54;
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + dx * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * L); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1;
  for (const f of [1 / 3, 2 / 3]) {
    ctx.beginPath(); ctx.moveTo(w * f, m); ctx.lineTo(w * f, h - m); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(m, h * f); ctx.lineTo(w - m, h * f); ctx.stroke();
  }
  ctx.fillStyle = "#fff"; ctx.font = "600 16px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(`PHOTO MODE · filter: ${FILTERS[extras.photoFilter]} · V filter · B exit`, w / 2, h - 18);
  ctx.restore();
}

// Extras board (N): wingman, dynamic events, daily seed, livery, replay.
export function drawExtrasBoard(ctx, w, h, extras) {
  ctx.save();
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "rgba(16,30,48,0.94)"); bg.addColorStop(1, "rgba(6,12,22,0.96)");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#ffb340"; ctx.fillRect(w / 2 - 32, 34, 64, 4);
  ctx.fillStyle = "#ffd98a"; ctx.textAlign = "center";
  ctx.font = "800 34px 'Segoe UI', system-ui, sans-serif"; ctx.letterSpacing = "1px";
  ctx.fillText("WINGMAN · EVENTS · DAILY CHALLENGE", w / 2, 84);
  ctx.letterSpacing = "0px"; ctx.font = "600 19px 'Segoe UI', system-ui, sans-serif"; ctx.fillStyle = "#d7e6f2";
  const rep = extras.replay.summary();
  const lines = [
    `AI wingman Pip flies your right wing — radio calls, flare marking, fuel warnings`,
    `Dynamic events today: ${extras.events.schedule.map((e) => `${e.kind} @ ${e.place}`).join("  ·  ")}`,
    `Answer inside the window: +250–400c each · answered ${extras.events.answered}/3 · earned ${extras.events.bonusEarned}c`,
    `Daily challenge ${extras.daily.label} — same seed, same events, same wind for every pilot`,
    `Custom livery: ${extras.paint.name}  (B in hangar cycles ${LIVERIES.length} paint schemes)`,
    rep ? `Replay: ${rep.seconds}s recorded · ${rep.km} km flown · top speed ${rep.topSpeed} km/h · best moment saved`
        : `Replay: your flight is recorded — best moment card after landing`,
    `Live rival Mara Voss races your route at par pace — split timer top-left, beat her split for pace bonus`,
    `${THERMALS.length} thermal columns give free lift (up to +9 m/s) — ride one and throttle back to save fuel`,
    `Photo mode: B in flight — rule-of-thirds frame, 4 filters, HUD-free shots`,
  ];
  lines.forEach((t, i) => {
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)";
    ctx.beginPath(); ctx.roundRect(120, 148 + i * 42 - 26, w - 240, 36, 8); ctx.fill();
    ctx.fillStyle = "#d7e6f2"; ctx.fillText(t, w / 2, 148 + i * 42);
  });
  // Livery swatches
  LIVERIES.forEach((l, i) => {
    const x = w / 2 - 330 + i * 118, y = h - 168;
    ctx.fillStyle = l.body; ctx.beginPath(); ctx.roundRect(x, y, 96, 54, 10); ctx.fill();
    ctx.fillStyle = l.trim; ctx.fillRect(x, y + 38, 96, 8);
    if (i === extras.livery) { ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 3; ctx.strokeRect(x - 4, y - 4, 104, 62); }
    ctx.fillStyle = "#d7e6f2"; ctx.font = "500 12px system-ui, sans-serif";
    ctx.fillText(l.name, x + 48, y + 76);
  });
  ctx.font = "500 15px system-ui, sans-serif"; ctx.fillStyle = "#9fb8cc";
  ctx.fillText("N close", w / 2, h - 36);
  ctx.restore();
}
