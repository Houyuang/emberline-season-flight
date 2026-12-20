// hud.js — instruments and every paper screen: lit gauges, compass,
// mission card, route strip, plus hangar / season / medals / board /
// school / extras panels. Panels are pure drawing from state; main.js
// owns keys and decisions.

import { AIRCRAFT, DIFFICULTIES, LIVERIES, MEDALS, PARTS, SORTIES, clamp } from "./data.js";
import { hullOf } from "./flight.js";
import { leaderboard, seasonVerdict } from "./career.js";

const FONT = "'Avenir Next','Segoe UI',sans-serif";
export function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = "rgba(13,18,32,0.88)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#ffd166"; ctx.font = `800 21px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText(title, x + 22, y + 34);
  ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.fillRect(x + 22, y + 46, w - 44, 1.5);
}
function line(ctx, text, x, y, colour = "#e6ecf7", size = 15, weight = 600) {
  ctx.fillStyle = colour; ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText(text, x, y);
}
function bar(ctx, x, y, w, frac, colour) {
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4.5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * clamp(frac, 0, 1)), 9, 4.5); ctx.fill();
}

function gauge(ctx, x, y, r, frac, label, value, dangerAt) {
  ctx.fillStyle = "rgba(10,14,24,0.78)";
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.7)"; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = dangerAt !== undefined && i / 10 >= dangerAt ? "#ff6b5e" : "rgba(230,236,247,0.75)";
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.fillStyle = "#f2f5fb"; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.16)"; // glass glint
  ctx.beginPath(); ctx.ellipse(x - r * 0.34, y - r * 0.42, r * 0.34, r * 0.16, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#9fb2cc"; ctx.font = `700 10px ${FONT}`; ctx.fillText(label, x, y + r - 13);
  ctx.fillStyle = "#ffffff"; ctx.font = `800 15px ${FONT}`; ctx.fillText(value, x, y + r + 17);
}

export function drawHud(ctx, w, h, f, state) {
  // Instrument cluster, bottom-left.
  gauge(ctx, 86, h - 104, 56, f.speed / 68, "SPEED kt", String(Math.round(f.speed * 1.94)), 0.88);
  gauge(ctx, 212, h - 104, 56, clamp(f.y / 700, 0, 1), "ALT m", String(Math.max(0, Math.round(f.y))));
  gauge(ctx, 338, h - 104, 56, f.fuel / f.fuelMax, "FUEL", `${Math.round(f.fuel / f.fuelMax * 100)}%`);
  // Throttle + hull strip beside the gauges.
  line(ctx, "THR", 424, h - 138, "#9fb2cc", 11, 700);
  bar(ctx, 424, h - 130, 120, f.throttle, "#ffb02e");
  line(ctx, "HULL", 424, h - 102, "#9fb2cc", 11, 700);
  bar(ctx, 424, h - 94, 120, hullOf(f) / 100, hullOf(f) > 55 ? "#7dd87d" : "#ff6b5e");
  line(ctx, `WIND ${state.windLabel}`, 424, h - 58, "#cfe0f4", 13, 700);
  if (state.combo > 1) line(ctx, `COMBO x${state.combo}`, 424, h - 34, "#ffd166", 17, 800);

  // Compass ribbon, top-centre.
  const headings = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  ctx.fillStyle = "rgba(10,14,24,0.66)";
  ctx.beginPath(); ctx.roundRect(w / 2 - 170, 16, 340, 34, 17); ctx.fill();
  ctx.textAlign = "center"; ctx.font = `700 14px ${FONT}`;
  for (let i = -4; i <= 4; i++) {
    const deg = ((Math.round(f.heading * 180 / Math.PI / 45) + i) % 8 + 8) % 8;
    ctx.fillStyle = i === 0 ? "#ffd166" : "rgba(230,236,247,0.75)";
    ctx.fillText(headings[deg], w / 2 + i * 37, 38);
  }
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.moveTo(w / 2 - 6, 52); ctx.lineTo(w / 2 + 6, 52); ctx.lineTo(w / 2, 60);
  ctx.closePath(); ctx.fill();

  // Mission card, top-left.
  const obj = state.objective;
  panel(ctx, 18, 16, 330, obj ? 118 : 92, state.sortieName);
  line(ctx, state.place, 40, 76, "#9fb2cc", 13);
  if (obj) {
    line(ctx, `▸ ${obj.label}`, 40, 100, "#ffffff", 16, 700);
    line(ctx, `${Math.round(obj.dist)} m · ${obj.hint}`, 40, 122, "#ffd166", 13);
  }

  // Season purse, top-right.
  panel(ctx, w - 268, 16, 250, 92, `🪙 ${state.coins} coins`);
  line(ctx, `Sortie ${state.sortieNo}/12 · ${state.difficulty}`, w - 246, 76, "#e6ecf7", 14);
  line(ctx, `Score ${state.score}`, w - 246, 96, "#9fb2cc", 13);

  // Route strip: valley progress with landmark ticks.
  const rx = w / 2 - 240, ry = h - 34;
  ctx.fillStyle = "rgba(10,14,24,0.6)";
  ctx.beginPath(); ctx.roundRect(rx - 14, ry - 16, 508, 30, 15); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 480, ry); ctx.stroke();
  for (const [z, label] of [[0, "STRIP"], [1400, "RING"], [2600, "CAMP"], [3800, "TOWER"], [5800, "FAR"]]) {
    const x = rx + clamp(z / 6100, 0, 1) * 480;
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(x, ry, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(230,236,247,0.8)"; ctx.font = `700 9px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(label, x, ry - 7);
  }
  const px = rx + clamp(f.z / 6100, 0, 1) * 480;
  ctx.fillStyle = "#ff5d5d"; ctx.beginPath(); ctx.arc(px, ry, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke();

  if (state.radio) { // Pip's radio line, bottom-centre above the strip
    ctx.fillStyle = "rgba(8,30,32,0.82)";
    const tw = Math.min(760, ctx.measureText(state.radio).width + 90);
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, h - 96, tw, 34, 17); ctx.fill();
    ctx.strokeStyle = "rgba(94,234,212,0.6)"; ctx.stroke();
    ctx.fillStyle = "#bff3ec"; ctx.font = `600 15px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(state.radio, w / 2, h - 74);
  }
  if (state.coach) {
    ctx.fillStyle = "rgba(13,18,32,0.85)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 330, 66, 660, 36, 18); ctx.fill();
    ctx.fillStyle = "#ffe9a8"; ctx.font = `700 16px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(state.coach, w / 2, 89);
  }
  if (f.stall) {
    ctx.fillStyle = "#ff6b5e"; ctx.font = `900 34px ${FONT}`; ctx.textAlign = "center";
    if (Math.sin(performance.now() / 160) > -0.2) ctx.fillText("⚠ STALL — nose down, add power", w / 2, 150);
  }
}

export function drawHangar(ctx, w, h, career, sel) {
  panel(ctx, w / 2 - 470, 54, 940, h - 108, "HANGAR — fleet, upgrades, liveries, difficulty");
  line(ctx, `🪙 ${career.coins} coins · difficulty ${DIFFICULTIES[career.difficulty].name} (X cycles) · B livery · 1/2/3 select-buy · Q/W/E/R upgrades · T repair · H close`,
       w / 2 - 448, 116, "#9fb2cc", 13.5);
  AIRCRAFT.forEach((plane, i) => {
    const x = w / 2 - 448 + i * 306, y = 134;
    const owned = career.owned.includes(plane.id);
    const active = career.planeId === plane.id;
    ctx.fillStyle = active ? "rgba(255,209,102,0.16)" : "rgba(255,255,255,0.05)";
    ctx.beginPath(); ctx.roundRect(x, y, 288, 300, 14); ctx.fill();
    ctx.strokeStyle = active ? "#ffd166" : "rgba(255,255,255,0.18)"; ctx.stroke();
    line(ctx, `${i + 1}. ${plane.name}`, x + 16, y + 30, "#ffffff", 18, 800);
    line(ctx, plane.blurb, x + 16, y + 54, "#9fb2cc", 12.5);
    line(ctx, `spd ${plane.speed}× · climb ${plane.climb}× · tank ${plane.tank}× · hull ${plane.hull}×`,
         x + 16, y + 78, "#cfe0f4", 12.5);
    line(ctx, owned ? (active ? "★ FLYING THIS" : "owned — press key to select") : `buy for ${plane.price}c`,
         x + 16, y + 102, owned ? "#7dd87d" : "#ffd166", 13.5, 700);
    plane.upgrades.forEach((up, j) => {
      const has = career.upgrades[plane.id].includes(j);
      line(ctx, `${"QWER"[j]} ${has ? "✓" : "·"} ${up.name}`, x + 16, y + 140 + j * 40,
           has ? "#7dd87d" : "#e6ecf7", 14, 700);
      line(ctx, has ? up.note : `${up.cost}c — ${up.note}`, x + 34, y + 158 + j * 40, "#8fa3bf", 12);
    });
  });
  const liv = LIVERIES[career.livery];
  line(ctx, "Livery:", w / 2 - 448, h - 118, "#e6ecf7", 15, 700);
  LIVERIES.forEach((l, i) => {
    const x = w / 2 - 380 + i * 64;
    ctx.fillStyle = l.body; ctx.beginPath(); ctx.roundRect(x, h - 140, 52, 30, 8); ctx.fill();
    ctx.fillStyle = l.trim; ctx.fillRect(x, h - 128, 52, 6);
    if (i === career.livery) { ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(x - 3, h - 143, 58, 36, 10); ctx.stroke(); }
  });
  line(ctx, liv.name, w / 2 + 24, h - 118, "#ffd166", 15, 700);
  if (sel?.message) line(ctx, sel.message, w / 2 - 448, h - 84, "#ffe9a8", 15, 700);
}

export function drawSeason(ctx, w, h, career) {
  panel(ctx, w / 2 - 430, 44, 860, h - 88, "SEASON — twelve sorties over the Emberline");
  SORTIES.forEach((s, i) => {
    const col = i < 6 ? 0 : 1, row = i % 6;
    const x = w / 2 - 404 + col * 428, y = 128 + row * 78;
    const done = career.done.includes(i), current = i === career.sortie && !done;
    ctx.fillStyle = current ? "rgba(255,209,102,0.15)" : "rgba(255,255,255,0.045)";
    ctx.beginPath(); ctx.roundRect(x, y, 404, 66, 12); ctx.fill();
    if (current) { ctx.strokeStyle = "#ffd166"; ctx.stroke(); }
    line(ctx, `${done ? "✓" : current ? "▸" : "·"} ${i + 1}. ${s.name}`, x + 16, y + 26,
         done ? "#7dd87d" : "#ffffff", 16, 800);
    line(ctx, `${s.place} · ${s.kind} · ${s.weather} · ${String(Math.floor(s.hour)).padStart(2, "0")}:${String(Math.round((s.hour % 1) * 60)).padStart(2, "0")}`,
         x + 16, y + 48, "#9fb2cc", 13);
    ctx.textAlign = "right"; ctx.fillStyle = "#ffd166"; ctx.font = `800 15px ${FONT}`;
    ctx.fillText(`${s.pay}c`, x + 386, y + 26); ctx.textAlign = "left";
  });
  line(ctx, "Enter flies the highlighted sortie · J closes", w / 2 - 404, h - 70, "#9fb2cc", 14);
}

export function drawMedals(ctx, w, h, career) {
  panel(ctx, w / 2 - 470, 54, 940, h - 108, `MEDAL WALL — ${career.medals.length}/${MEDALS.length} earned`);
  MEDALS.forEach((m, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = w / 2 - 448 + col * 230, y = 128 + row * 74;
    const got = career.medals.includes(m.name);
    ctx.fillStyle = got ? "rgba(255,209,102,0.14)" : "rgba(255,255,255,0.04)";
    ctx.beginPath(); ctx.roundRect(x, y, 214, 62, 12); ctx.fill();
    const medalColour = m.tier === "gold" ? "#ffd166" : m.tier === "silver" ? "#cfd8e6" : "#d99a5c";
    ctx.fillStyle = got ? medalColour : "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.arc(x + 26, y + 31, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = got ? "#3a2c10" : "rgba(255,255,255,0.4)";
    ctx.font = `900 15px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(got ? "★" : "?", x + 26, y + 37); ctx.textAlign = "left";
    line(ctx, m.name, x + 50, y + 29, got ? "#ffffff" : "#7d8ea9", 13.5, 700);
    line(ctx, m.tier, x + 50, y + 48, "#8fa3bf", 11.5);
  });
  line(ctx, "K closes", w / 2 - 448, h - 84, "#9fb2cc", 14);
}

export function drawBoard(ctx, w, h, career, settled) {
  const verdict = seasonVerdict(career);
  panel(ctx, w / 2 - 380, 64, 760, h - 128,
        settled ? `SEASON SETTLEMENT — ${verdict.title}` : "SEASON LEADERBOARD");
  verdict.board.forEach((row, i) => {
    const y = 140 + i * 52;
    ctx.fillStyle = row.you ? "rgba(255,209,102,0.18)" : "rgba(255,255,255,0.045)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 348, y, 696, 42, 10); ctx.fill();
    line(ctx, `${i + 1}.`, w / 2 - 326, y + 28, "#ffd166", 17, 800);
    line(ctx, row.name, w / 2 - 282, y + 28, row.you ? "#ffffff" : "#cfe0f4", 17, row.you ? 800 : 600);
    ctx.textAlign = "right"; ctx.fillStyle = "#ffd166"; ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`${row.total} pts`, w / 2 + 322, y + 28); ctx.textAlign = "left";
  });
  line(ctx, `Sorties flown ${verdict.sorties}/12 · medals ${verdict.medals}/${MEDALS.length} · purse ${verdict.coins}c`,
       w / 2 - 348, h - 116, "#e6ecf7", 15, 700);
  line(ctx, settled ? "Enter starts a fresh season · L closes" : "L closes",
       w / 2 - 348, h - 88, "#9fb2cc", 14);
}

export function drawSchool(ctx, w, h) {
  panel(ctx, w / 2 - 430, 54, 860, h - 108, "FLIGHT SCHOOL — read once, fly all season");
  const rows = [
    ["W / S", "throttle up / down — fuel burns with throttle squared"],
    ["A / D or ← →", "bank; the bank makes the turn, speed sets its radius"],
    ["↑ / ↓", "pitch — climb trades speed, dive buys it back"],
    ["Space", "drop the supply crate (lead the camp, mind the wind)"],
    ["F", "photo pass by the fire tower / event marker"],
    ["D / G", "when the front hits: divert around it, or push through"],
    ["H J K L N O", "hangar · season · medals · leaderboard · extras · school"],
    ["B / V", "photo mode in flight · cycle its filter"],
    ["C", "chase / cockpit view"],
    ["P / R / M", "pause · restart sortie · mute"],
  ];
  rows.forEach(([key, what], i) => {
    const y = 132 + i * 42;
    ctx.fillStyle = "rgba(255,209,102,0.14)";
    ctx.beginPath(); ctx.roundRect(w / 2 - 404, y - 24, 150, 32, 8); ctx.fill();
    ctx.fillStyle = "#ffd166"; ctx.font = `800 15px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(key, w / 2 - 329, y - 3); ctx.textAlign = "left";
    line(ctx, what, w / 2 - 232, y - 3, "#e6ecf7", 15.5);
  });
  line(ctx, "Land gently on a strip to refuel, repair and bank the sortie. O closes.",
       w / 2 - 404, h - 84, "#9fb2cc", 14);
}

export function drawExtras(ctx, w, h, career, extras) {
  panel(ctx, w / 2 - 430, 54, 860, h - 108, "EXTRAS — daily, replay, photo, damage");
  line(ctx, `📅 ${extras.daily.label}`, w / 2 - 404, 132, "#ffffff", 17, 800);
  line(ctx, `Same wind (${extras.daily.windBoost >= 0 ? "+" : ""}${extras.daily.windBoost} m/s) and event for every pilot today. Press Y to fly it.`,
       w / 2 - 404, 158, "#9fb2cc", 14);
  line(ctx, `🎬 Replay: ${extras.replayFrames} frames recorded · best moment "${extras.bestMoment || "—"}" · press U to watch`,
       w / 2 - 404, 202, "#ffffff", 16, 700);
  line(ctx, `📷 Photos taken ${career.photos} · filter ${extras.filter} · B photo mode in flight, V cycles filter`,
       w / 2 - 404, 240, "#ffffff", 16, 700);
  line(ctx, `🎨 Livery ${LIVERIES[career.livery].name} (B in hangar) · wingman Pip flies your right wing`,
       w / 2 - 404, 278, "#ffffff", 16, 700);
  line(ctx, "AIRFRAME DAMAGE", w / 2 - 404, 330, "#ffd166", 15, 800);
  PARTS.forEach((part, i) => {
    const x = w / 2 - 404 + (i % 3) * 282, y = 352 + Math.floor(i / 3) * 64;
    const hp = extras.parts[part];
    line(ctx, part, x, y, "#e6ecf7", 14, 700);
    bar(ctx, x, y + 10, 208, hp / 100, hp > 60 ? "#7dd87d" : hp > 30 ? "#ffb02e" : "#ff6b5e");
    line(ctx, `${Math.round(hp)}%`, x + 216, y + 20, "#9fb2cc", 12.5);
  });
  line(ctx, `Repair all for ${extras.repairCost}c (T) · N closes`, w / 2 - 404, h - 84, "#9fb2cc", 14);
}

export function drawFrontChoice(ctx, w, h, front) {
  panel(ctx, w / 2 - 360, h / 2 - 130, 720, 260, "⛈ WEATHER FRONT AHEAD");
  line(ctx, "A squall line sits across the valley. Pip is watching your call.", w / 2 - 332, h / 2 - 52, "#e6ecf7", 16);
  line(ctx, "D — DIVERT around it: +90 s, safe, pay −15%", w / 2 - 332, h / 2 - 4, "#7dd87d", 18, 800);
  line(ctx, "G — PUSH through: full pay, gusts, hail can bend parts", w / 2 - 332, h / 2 + 38, "#ffb02e", 18, 800);
  line(ctx, `Front strength ${front.strength.toFixed(1)} · your hull ${Math.round(front.hull)}% · fuel ${Math.round(front.fuel)}%`,
       w / 2 - 332, h / 2 + 84, "#9fb2cc", 14);
}

export function drawPhotoFrame(ctx, w, h, filter) {
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 2;
  for (const fx of [w / 3, 2 * w / 3]) { ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx, h); ctx.stroke(); }
  for (const fy of [h / 3, 2 * h / 3]) { ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(w, fy); ctx.stroke(); }
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.fillStyle = "rgba(10,14,24,0.75)";
  ctx.beginPath(); ctx.roundRect(w / 2 - 260, h - 74, 520, 40, 20); ctx.fill();
  ctx.fillStyle = "#ffe9a8"; ctx.font = `700 16px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText(`📷 PHOTO MODE · filter ${filter} · F shutter · V filter · B exit`, w / 2, h - 48);
}

export const PHOTO_FILTERS = ["Clear", "Golden", "Mono", "Ember"];
export function applyPhotoFilter(ctx, w, h, filter) {
  if (filter === "Golden") { ctx.fillStyle = "rgba(255,170,60,0.20)"; ctx.fillRect(0, 0, w, h); }
  if (filter === "Ember") { ctx.fillStyle = "rgba(200,60,30,0.18)"; ctx.fillRect(0, 0, w, h); }
  if (filter === "Mono") { ctx.fillStyle = "rgba(120,130,150,0.42)"; ctx.fillRect(0, 0, w, h); }
}
