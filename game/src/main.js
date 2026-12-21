// Emberline Season Flight — main loop and game state.
// 12 sorties · 3 aircraft · 12 upgrades · 24 medals · 6 thermals · 1 live rival.
// Each sortie chains four judged tasks: ring gate, supply drop, photo
// survey, landing. Sortie 7 adds the divert-or-push storm decision.
import { SORTIES, AIRCRAFT, LIVERIES, RIVAL, WINGMAN } from "./missions.js";
import { newFlight, stepFlight, clamp } from "./flight.js";
import { drawWorld, drawFighter, drawRing, project } from "./scene.js";
import { drawHUD, panel, C } from "./hud.js";
import { newCareer, DIFFICULTIES, PARTS, repairCost, repairAll, buyUpgrade, hurt, award, UPGRADES, UPGRADE_COST, MEDALS } from "./career.js";
import { dailyEvents, radioLine, Replay } from "./extras.js";
import { Juice } from "./juice.js";
import { Sound } from "./sound.js";
import { Controls } from "./controls.js";
import { drawSilhouette, specBars } from "./aircraft.js";
import { groundHeight } from "./terrain.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let W = 1280, H = 720;
function resize() {
  W = canvas.width = Math.min(1600, innerWidth);
  H = canvas.height = Math.min(1000, innerHeight);
}
addEventListener("resize", resize); resize();

const keys = new Controls();
const juice = new Juice();
const sound = new Sound();
const career = newCareer();
const replay = new Replay();
const events = dailyEvents();

let screen = "fly"; // fly | hangar | season | board | medals | tutorial | storm | extras | done
let flight, task, combo, toast, toastT, radio, radioT, eventIdx, activeEvent;
let stormChoice = null, photoMode = false, filter = 0, seasonT = 0;

function sortie() { return SORTIES[career.sortie]; }
function craft() { return AIRCRAFT[career.aircraft]; }
function diff() { return DIFFICULTIES[career.difficulty]; }

function startSortie() {
  flight = newFlight(craft(), diff());
  task = { stage: 0, ringZ: 1500, dropZ: 3300, photoZ: 5100, landZ: 8600, misses: 0 };
  combo = 0; toast = null; radio = null; eventIdx = 0; activeEvent = null;
  stormChoice = null; seasonT = 0;
  if (career.sortie === 6) screen = "storm"; else screen = "fly";
}
startSortie();

function say(text) { toast = text; toastT = 3.2; }
function score(points, label) {
  combo++;
  career.bestCombo = Math.max(career.bestCombo, combo);
  const gained = Math.round(points * (1 + (combo - 1) * 0.25));
  career.score += gained;
  juice.pop(W / 2, H * 0.36, `+${gained} ${label}`, C.green);
  juice.burst(W / 2, H * 0.44, C.amber, 22);
  sound.success(combo);
  if (combo >= 4) award(career, 12);
  if (combo >= 8) award(career, 13);
}
function miss(label) {
  combo = 0; task.misses++;
  juice.pop(W / 2, H * 0.36, label, C.red);
  juice.kick(5); sound.fail();
}

function finishSortie(landedWell) {
  const s = sortie();
  const paceBonus = Math.max(0, Math.round((s.par - seasonT) * 4));
  const pay = Math.round((s.pay + paceBonus) * diff().pay);
  career.coins += pay;
  career.done = Math.max(career.done, career.sortie + 1);
  award(career, career.sortie);
  if (flight.split > 0) award(career, 15);
  if (task.misses === 0) award(career, 18);
  if (landedWell) award(career, 17);
  say(`Sortie complete +${pay}c · pace bonus ${paceBonus}c`);
  if (career.sortie >= 11) {
    award(career, 23);
    if (career.difficulty === 2) award(career, 19);
    screen = "done";
  } else {
    career.sortie++;
    startSortie();
  }
}

function update(dt) {
  sound.pad(dt, sortie().time);
  if (toastT > 0) toastT -= dt; else toast = null;
  if (screen !== "fly") return;
  seasonT += dt;
  const input = keys.axis();
  const res = stepFlight(flight, input, sortie(), craft(), dt);
  replay.record(flight, dt);
  if (flight.thermal) award(career, 14);

  const r = radioLine(flight, sortie());
  if (r && r !== radio) { radio = r; radioT = 4; }
  if (radioT > 0) radioT -= dt; else radio = null;

  // dynamic events on the daily seed schedule
  if (!activeEvent && eventIdx < events.length && seasonT >= events[eventIdx].at) {
    activeEvent = { ...events[eventIdx], until: seasonT + 45 };
    sound.sting();
  }
  if (activeEvent && seasonT > activeEvent.until) { activeEvent = null; eventIdx++; miss("Event window missed"); }

  const s = sortie();
  const zInLeg = flight.z;
  if (task.stage === 0) { // ring gate
    if (zInLeg >= task.ringZ) {
      const dx = Math.abs(flight.x), dy = Math.abs(flight.y - 360);
      if (dx < s.ring * 1.7 && dy < s.ring * 1.5) score(300, "RING");
      else miss("Ring missed");
      task.stage = 1;
    }
  } else if (task.stage === 1) { // supply drop with X near the zone
    if (keys.hit("KeyX")) {
      if (Math.abs(zInLeg - task.dropZ) < s.drop && Math.abs(flight.x) < 260) score(400, "DROP");
      else miss("Drop off target");
      task.stage = 2;
    } else if (zInLeg > task.dropZ + s.drop * 1.6) { miss("Drop window passed"); task.stage = 2; }
  } else if (task.stage === 2) { // photo survey with P in range band
    if (keys.hit("KeyP")) {
      const d = Math.abs(zInLeg - task.photoZ);
      if (d < s.photo && flight.y > 240 && flight.y < 640) { score(350, "PHOTO"); award(career, 16); }
      else miss("Photo out of band");
      task.stage = 3;
    } else if (zInLeg > task.photoZ + s.photo * 1.8) { miss("Photo window passed"); task.stage = 3; }
  } else if (task.stage === 3) { // judged landing at the field
    if (keys.hit("Enter") || zInLeg >= task.landZ) {
      const soft = Math.abs(flight.vy) < 9 && Math.abs(flight.x) < 320;
      if (!soft) {
        hurt(career, "Gear", 26, diff());
        hurt(career, "Wing", 12, diff());
        juice.kick(13);
        say("Hard landing — gear and wing damaged");
      }
      score(soft ? 500 : 180, soft ? "SOFT LANDING" : "LANDING");
      finishSortie(soft);
    }
  }
  if (res.crashed) {
    hurt(career, "Engine", 34, diff()); hurt(career, "Tail", 22, diff());
    juice.kick(16); miss("Terrain strike");
    flight.y = res.ground + 190; flight.vy = 0;
  }
  if (activeEvent && keys.hit("KeyE")) {
    career.coins += activeEvent.reward;
    career.eventsDone++;
    award(career, 20);
    score(activeEvent.reward, "EVENT");
    activeEvent = null; eventIdx++;
  }
}

function objectiveText() {
  const s = sortie();
  const names = [
    [`Thread the ring at ${s.place}`, `gate ${s.ring}m · wind ${s.wind.toFixed(1)} m/s · vs Mara live`],
    [`Drop supplies on the zone`, `press X inside ${s.drop}m of the marker`],
    [`Photo survey of ${s.place}`, `press P within ${s.photo}m, altitude 240-640m`],
    [`Land at Northlight Field`, `Enter to land · soft touchdown pays more`],
  ];
  return names[task.stage];
}

function draw() {
  const s = sortie();
  const cam = { x: flight.x * 0.72, y: flight.y, z: flight.z };
  drawWorld(ctx, W, H, cam, s, flight.t);

  // objective markers
  if (screen === "fly" || screen === "storm") {
    if (task.stage === 0) {
      const p = project(cam, 0, 360, task.ringZ, W, H);
      drawRing(ctx, p, s.ring, C.amber, flight.t * 2);
    }
    if (task.stage === 1) {
      const p = project(cam, 0, groundHeight(0, task.dropZ) + 10, task.dropZ, W, H);
      if (p) {
        ctx.strokeStyle = C.green; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(14, s.drop * p.s), Math.max(6, s.drop * p.s * 0.3), 0, 0, 7); ctx.stroke();
        ctx.fillStyle = C.green; ctx.font = "800 15px system-ui"; ctx.textAlign = "center";
        ctx.fillText("DROP ZONE — X", p.x, p.y - 18);
      }
    }
    if (task.stage === 2) {
      const p = project(cam, -300, 380, task.photoZ, W, H);
      if (p) {
        ctx.strokeStyle = C.cyan; ctx.lineWidth = 3;
        ctx.strokeRect(p.x - 46, p.y - 34, 92, 68);
        ctx.fillStyle = C.cyan; ctx.font = "800 15px system-ui"; ctx.textAlign = "center";
        ctx.fillText("PHOTO — P", p.x, p.y - 46);
      }
    }
    // live rival ahead on the same route
    const rp = project(cam, 150 + Math.sin(flight.t * 0.6) * 60, 350 + Math.sin(flight.t * 0.9) * 26,
      Math.max(flight.z + 260, flight.rivalZ), W, H);
    if (rp) drawFighter(ctx, rp.x, rp.y, Math.min(0.34, Math.max(0.13, rp.s * 0.3)), Math.sin(flight.t) * 0.3,
      RIVAL.color, "#3a3f46", 0.8, flight.t, RIVAL.name);
    // wingman Pip in right-front formation, always in frame
    drawFighter(ctx, W * 0.72, H * 0.58 + Math.sin(flight.t * 1.7) * 8, 0.62,
      flight.bank * 0.7, WINGMAN.color, "#274b52", flight.throttle, flight.t, WINGMAN.name);
    // player Baidi, large at lower centre
    const livery = LIVERIES[career.livery][1];
    drawFighter(ctx, W / 2 - flight.bank * 60, H * 0.74 - flight.pitch * 26, 1.55,
      flight.bank, livery, craft().accent, flight.throttle, flight.t, null);
    if (flight.speed < 48) { // stall buffet
      ctx.fillStyle = "rgba(255,60,40,0.13)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.red; ctx.font = "800 26px system-ui"; ctx.textAlign = "center";
      ctx.fillText("STALL — nose down / throttle up", W / 2, H * 0.3);
    }
  }

  const [obj, sub] = objectiveText();
  drawHUD(ctx, W, H, {
    sortieIdx: career.sortie, sortie: s, objective: obj, objectiveSub: sub,
    score: career.score, combo, coins: career.coins, split: flight.split,
    bank: flight.bank, t: flight.t, speed: flight.speed,
    alt: flight.y - groundHeight(flight.x, flight.z % 8600),
    wind: s.wind * diff().wind, fuel: flight.fuel,
    done: career.done, medals: career.medals.size,
    thermal: flight.thermal,
    event: activeEvent ? `EVENT: ${activeEvent.kind} — press E (${Math.ceil(activeEvent.until - seasonT)}s) +${activeEvent.reward}c` : null,
    radio, toast,
  });
  juice.draw(ctx, W, H, 1 / 60, flight.speed);
  if (photoMode) {
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2;
    for (const fx of [W / 3, 2 * W / 3]) { ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx, H); ctx.stroke(); }
    for (const fy of [H / 3, 2 * H / 3]) { ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(W, fy); ctx.stroke(); }
    ctx.fillStyle = C.ink; ctx.font = "700 15px system-ui"; ctx.textAlign = "center";
    ctx.fillText(`PHOTO MODE · filter ${filter + 1}/4 · B exit · V filter`, W / 2, 34);
  }
  if (screen !== "fly") drawScreen();
}

function dim() { ctx.fillStyle = "rgba(4,10,18,0.62)"; ctx.fillRect(0, 0, W, H); }

function drawScreen() {
  dim();
  const pw = Math.min(980, W - 80), ph = Math.min(600, H - 70);
  const x = (W - pw) / 2, y = (H - ph) / 2;
  if (screen === "hangar") {
    panel(ctx, x, y, pw, ph, `HANGAR — ${career.coins}c · ${diff().name} (X difficulty)`);
    AIRCRAFT.forEach((c, i) => {
      const cx = x + 40 + i * ((pw - 80) / 3);
      const sel = career.aircraft === i;
      ctx.fillStyle = sel ? "rgba(245,184,61,0.16)" : "rgba(255,255,255,0.05)";
      ctx.beginPath(); ctx.roundRect(cx, y + 62, (pw - 110) / 3, 250, 12); ctx.fill();
      if (sel) { ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.stroke(); }
      drawSilhouette(ctx, cx + (pw - 110) / 6, y + 138, 0.85, LIVERIES[career.livery][1], c.accent);
      ctx.fillStyle = C.ink; ctx.font = "800 19px system-ui"; ctx.textAlign = "center";
      ctx.fillText(c.name, cx + (pw - 110) / 6, y + 218);
      ctx.fillStyle = C.slate; ctx.font = "600 13px system-ui";
      ctx.fillText(`${c.role} · key ${i + 1}${sel ? " · SELECTED" : ""}`, cx + (pw - 110) / 6, y + 238);
      specBars(ctx, cx + 18, y + 258, (pw - 110) / 3 - 36, c);
    });
    ctx.textAlign = "left"; ctx.font = "700 16px system-ui";
    UPGRADES.forEach((u, i) => {
      const lvl = career.upgrades[career.aircraft][i];
      const cost = lvl >= 3 ? "MAX" : `${UPGRADE_COST[i] * (lvl + 1)}c`;
      ctx.fillStyle = C.ink;
      ctx.fillText(`${u} Lv${lvl} — U${i + 1} buy (${cost})`, x + 44, y + 356 + i * 30);
      ctx.fillStyle = C.amber;
      ctx.fillText("●".repeat(lvl) + "○".repeat(3 - lvl), x + 430, y + 356 + i * 30);
    });
    ctx.font = "700 16px system-ui"; ctx.fillStyle = C.slate;
    ctx.fillText("DAMAGE", x + 560, y + 356);
    PARTS.forEach((p, i) => {
      const d = career.damage[p];
      ctx.fillStyle = d > 40 ? C.red : d > 0 ? C.amber : C.green;
      ctx.font = "600 15px system-ui";
      ctx.fillText(`${p}: ${Math.round(d)}%`, x + 560, y + 384 + i * 26);
    });
    ctx.fillStyle = C.cyan; ctx.font = "700 16px system-ui";
    ctx.fillText(`T repair all (${repairCost(career)}c) · B livery: ${LIVERIES[career.livery][0]} · H close`, x + 44, y + ph - 26);
  } else if (screen === "season") {
    panel(ctx, x, y, pw, ph, "SEASON — 12 SORTIES");
    SORTIES.forEach((s, i) => {
      const yy = y + 84 + i * 40;
      if (i === career.sortie) { ctx.fillStyle = "rgba(245,184,61,0.18)"; ctx.fillRect(x + 24, yy - 24, pw - 48, 34); }
      ctx.textAlign = "left"; ctx.font = "700 17px system-ui";
      ctx.fillStyle = i < career.done ? C.green : i === career.sortie ? C.amber : C.ink;
      ctx.fillText(`${i + 1}. ${s.name}`, x + 44, yy);
      ctx.fillStyle = C.slate; ctx.font = "600 14px system-ui"; ctx.textAlign = "right";
      ctx.fillText(`${s.place} · ${s.terrain} · wind ${s.wind.toFixed(1)} · ${s.pay}c`, x + pw - 44, yy);
    });
  } else if (screen === "board") {
    panel(ctx, x, y, pw, ph, "SEASON LEADERBOARD");
    const rows = [
      ["Mara Voss", 18400], ["You", career.score], ["Pip (wingman)", 12100],
      ["Sable Chen", 11850], ["Ilya Petrov", 10920], ["June Park", 9870],
    ].sort((a, b) => b[1] - a[1]);
    rows.forEach(([name, pts], i) => {
      const yy = y + 110 + i * 58;
      if (name === "You") { ctx.fillStyle = "rgba(245,184,61,0.18)"; ctx.fillRect(x + 24, yy - 30, pw - 48, 46); }
      ctx.textAlign = "left"; ctx.font = "800 21px system-ui";
      ctx.fillStyle = name === "You" ? C.amber : C.ink;
      ctx.fillText(`${i + 1}. ${name}`, x + 48, yy);
      ctx.fillStyle = "rgba(87,215,232,0.5)";
      ctx.fillRect(x + 360, yy - 18, (pw - 560) * pts / 19000, 18);
      ctx.fillStyle = C.cyan; ctx.textAlign = "right";
      ctx.fillText(String(pts), x + pw - 48, yy);
    });
    const rep = replay.summary();
    ctx.textAlign = "left"; ctx.fillStyle = C.slate; ctx.font = "600 16px system-ui";
    ctx.fillText(`Replay card: ${rep.km.toFixed(1)} km · top ${rep.topKmh} km/h · ${career.coins}c · ${career.medals.size}/24 medals · L close`, x + 48, y + ph - 34);
  } else if (screen === "medals") {
    panel(ctx, x, y, pw, ph, `MEDAL WALL — ${career.medals.size}/24`);
    MEDALS.forEach((m, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const mx = x + 40 + col * ((pw - 80) / 4), my = y + 80 + row * 78;
      const got = career.medals.has(i);
      ctx.fillStyle = got ? "rgba(245,184,61,0.22)" : "rgba(255,255,255,0.05)";
      ctx.beginPath(); ctx.roundRect(mx, my, (pw - 110) / 4, 64, 10); ctx.fill();
      ctx.fillStyle = got ? C.amber : "#5a6a7c";
      ctx.beginPath(); ctx.arc(mx + 26, my + 32, 15, 0, 7); ctx.fill();
      ctx.fillStyle = got ? C.ink : C.slate; ctx.font = "700 14px system-ui"; ctx.textAlign = "left";
      ctx.fillText(m, mx + 50, my + 38);
    });
  } else if (screen === "tutorial") {
    panel(ctx, x, y, pw, ph, "FLIGHT SCHOOL");
    const lines = [
      "1. Arrows steer the Baidi; W/S work the throttle.",
      "2. Thread the amber ring, drop with X, photograph with P.",
      "3. Land soft at Northlight Field with Enter — hard hits cost repairs.",
      "4. Golden columns are thermals: ride them for free lift.",
      "5. Mara Voss races your route live; watch the split clock.",
      "6. Pip flies your right wing and calls hazards on radio.",
      "7. Events (fire, rescue, lost hiker) pay if you answer with E in time.",
      "8. H hangar buys upgrades; K medals; L board; N extras; B photo mode.",
    ];
    lines.forEach((l, i) => {
      ctx.fillStyle = C.ink; ctx.font = "600 19px system-ui"; ctx.textAlign = "left";
      ctx.fillText(l, x + 52, y + 112 + i * 52);
    });
  } else if (screen === "extras") {
    panel(ctx, x, y, pw, ph, "EXTRAS — BEYOND THE SEASON");
    const lines = [
      ["Wingman Pip", "formation flight + radio hazard calls"],
      ["Live rival Mara Voss", "same route, live split clock"],
      ["6 thermal columns", "named lift, birds mark the cores"],
      ["Dynamic events", "wildfire / rescue / lost hiker, 45s window"],
      ["Daily challenge seed", events.map(e => `${e.kind}@${e.at}s`).join(" · ")],
      ["6 liveries", LIVERIES.map(l => l[0]).join(" · ")],
      ["Photo mode + replay", "B thirds grid, V filters, board replay card"],
    ];
    lines.forEach(([a, b], i) => {
      ctx.textAlign = "left"; ctx.fillStyle = C.amber; ctx.font = "800 19px system-ui";
      ctx.fillText(a, x + 52, y + 112 + i * 60);
      ctx.fillStyle = C.slate; ctx.font = "600 16px system-ui";
      ctx.fillText(b, x + 52, y + 138 + i * 60);
    });
    LIVERIES.forEach((l, i) => {
      ctx.fillStyle = l[1];
      ctx.beginPath(); ctx.roundRect(x + 52 + i * 74, y + ph - 74, 60, 34, 8); ctx.fill();
    });
  } else if (screen === "storm") {
    panel(ctx, x, y + 60, pw, ph - 120, "GALE SADDLE — STORM DECISION");
    ctx.font = "600 19px system-ui"; ctx.fillStyle = C.ink; ctx.textAlign = "left";
    ctx.fillText("The front is sitting on the saddle. Two ways through:", x + 52, y + 170);
    ctx.fillStyle = "rgba(87,215,232,0.14)";
    ctx.beginPath(); ctx.roundRect(x + 52, y + 200, (pw - 130) / 2, 150, 12); ctx.fill();
    ctx.fillStyle = C.cyan; ctx.font = "800 22px system-ui";
    ctx.fillText("D — DIVERT", x + 76, y + 246);
    ctx.fillStyle = C.ink; ctx.font = "600 16px system-ui";
    ctx.fillText("Around Lake Sorrow. Safe,", x + 76, y + 282);
    ctx.fillText("+150c, no storm medal.", x + 76, y + 308);
    ctx.fillStyle = "rgba(245,184,61,0.16)";
    ctx.beginPath(); ctx.roundRect(x + pw / 2 + 14, y + 200, (pw - 130) / 2, 150, 12); ctx.fill();
    ctx.fillStyle = C.amber; ctx.font = "800 22px system-ui";
    ctx.fillText("G — PUSH THROUGH", x + pw / 2 + 38, y + 246);
    ctx.fillStyle = C.ink; ctx.font = "600 16px system-ui";
    ctx.fillText("900c sortie, damage risk,", x + pw / 2 + 38, y + 282);
    ctx.fillText("Storm Caller medal on the line.", x + pw / 2 + 38, y + 308);
  } else if (screen === "done") {
    panel(ctx, x, y + 40, pw, ph - 80, "SEASON COMPLETE");
    const rep = replay.summary();
    ctx.fillStyle = C.ink; ctx.font = "700 22px system-ui"; ctx.textAlign = "left";
    ctx.fillText(`Score ${career.score} · ${career.coins}c · medals ${career.medals.size}/24`, x + 52, y + 170);
    ctx.font = "600 18px system-ui"; ctx.fillStyle = C.slate;
    ctx.fillText(`Best combo x${career.bestCombo} · events answered ${career.eventsDone}`, x + 52, y + 216);
    ctx.fillText(`Replay: ${rep.km.toFixed(1)} km flown, top speed ${rep.topKmh} km/h`, x + 52, y + 254);
    ctx.fillText("R — fly the season again", x + 52, y + 310);
  }
}

function handleKeys() {
  if (keys.pressed.size) sound.ensure();
  const toggle = (code, name) => {
    if (keys.hit(code)) screen = screen === name ? "fly" : name;
  };
  if (screen === "storm") {
    if (keys.hit("KeyD")) { stormChoice = "divert"; career.coins += 150; say("Diverted via Lake Sorrow +150c"); screen = "fly"; }
    if (keys.hit("KeyG")) { stormChoice = "push"; say("Pushing through Gale Saddle"); screen = "fly"; }
    return;
  }
  toggle("KeyH", "hangar"); toggle("KeyL", "board"); toggle("KeyK", "medals");
  toggle("KeyO", "tutorial"); toggle("KeyN", "extras");
  if (keys.hit("KeyB")) {
    if (screen === "hangar") { career.livery = (career.livery + 1) % LIVERIES.length; award(career, 22); }
    else photoMode = !photoMode;
  }
  if (keys.hit("KeyV") && photoMode) filter = (filter + 1) % 4;
  if (keys.hit("KeyR")) { career.sortie = 0; startSortie(); }
  if (screen === "hangar") {
    for (let i = 0; i < 3; i++) if (keys.hit(`Digit${i + 1}`)) career.aircraft = i;
    if (keys.hit("KeyX")) career.difficulty = (career.difficulty + 1) % 3;
    if (keys.hit("KeyT") && repairAll(career)) say("All repairs done");
    // U then digit buys; plain U buys first affordable upgrade
    if (keys.hit("KeyU")) {
      for (let i = 0; i < 4; i++) if (buyUpgrade(career, i)) { say(`${UPGRADES[i]} upgraded`); break; }
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  update(dt);
  draw();
  keys.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// deterministic hooks for headless screenshot checks
window.__emberline = { career, startSortie, setScreen: s => { screen = s; }, get flight() { return flight; } };
const shotParam = new URLSearchParams(location.search).get("screen");
if (shotParam) screen = shotParam;
const sortieParam = Number(new URLSearchParams(location.search).get("sortie"));
if (sortieParam >= 1 && sortieParam <= 12) { career.sortie = sortieParam - 1; startSortie(); if (shotParam) screen = shotParam; }
