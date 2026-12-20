// main.js — Emberline Season Flight. Owns the loop, keys, mission
// chain, weather-front decision, dynamic events, Pip the wingman,
// replay recording and photo mode; the other modules own their crafts.

import { EVENT_KINDS, LIVERIES, SORTIES, clamp, seeded } from "./data.js";
import { groundHeight } from "./world.js";
import { dropCrate, hullOf, newFlight, repairAll, repairCost, stepFlight } from "./flight.js";
import { award, buyPlane, buyUpgrade, dailyChallenge, difficultyOf,
         loadCareer, planeOf, saveCareer } from "./career.js";
import { Juice } from "./fx.js";
import { Sound } from "./audio.js";
import { drawPlane, drawScene } from "./render.js";
import { PHOTO_FILTERS, applyPhotoFilter, drawBoard, drawExtras, drawFrontChoice,
         drawHangar, drawHud, drawMedals, drawPhotoFrame, drawSchool, drawSeason } from "./hud.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const PIP_LIVERY = { body: "#1f8a8c", trim: "#e8f6f4", accent: "#0d4d4f" };

const career = loadCareer();
const juice = new Juice();
const sound = new Sound();
const keys = new Set();
let screen = "fly"; // fly | hangar | season | medals | board | school | extras
let paused = false, cockpit = false, photoMode = false, filterIndex = 0;
let hangarMessage = "", radio = "", radioUntil = 0, coach = "";
let sortieIndex = Math.min(career.sortie, 11);
let daily = null, score = 0, settled = false;

let f, objectives = [], objectiveAt = 0, front = null, event = null;
let replay = [], replayPlay = null, bestMoment = "", sortieTime = 0;
let pip = { bob: 0 };

function say(text, seconds = 4.5) {
  radio = text; radioUntil = performance.now() + seconds * 1000;
  sound.radio();
}

function buildObjectives(sortie) {
  const ring = { kind: "ring", label: "Thread the beacon ring", x: 120, y: 150, z: 1400,
                 hint: "climb to 150 m", points: 300 };
  const drop = { kind: "drop", label: "Drop supplies on the camp", x: -260, y: 40, z: 2600,
                 hint: "Space to drop, lead the target", points: 500 };
  const photo = { kind: "photo", label: "Photo pass by the fire tower", x: 340, y: 90, z: 3800,
                  hint: "low and close, then F", points: 450 };
  const land = { kind: "land", label: "Land on the far strip", x: 0, y: 6, z: 5800,
                 hint: "gentle sink, wings level", points: 600 };
  const gate = (i, x, z) => ({ kind: "gate", label: `Slalom gate ${i}`, x, y: 110, z,
                                hint: "thread it clean", points: 320 });
  switch (sortie.kind) {
    case "slalom": return [gate(1, -180, 1300), gate(2, 220, 2400), gate(3, -140, 3500), land];
    case "photo":  return [ring, photo, drop, land];
    case "mail":   return [ring, drop, ring2(), land];
    case "drop":   return [drop, ring, photo, land];
    case "finale": return [ring, drop, photo, gate(9, 0, 4800), land];
    default:       return [ring, drop, photo, land];
  }
  function ring2() { return { kind: "ring", label: "Thread the return ring", x: -160, y: 170, z: 4600,
                              hint: "mind the saddle wind", points: 380 }; }
}

function startSortie(index, isDaily = false) {
  sortieIndex = index;
  const sortie = SORTIES[index];
  const plane = planeOf(career);
  f = newFlight(plane, career.upgrades[plane.id]);
  if (career.parts) f.parts = { ...career.parts }; // damage carries until repaired
  objectives = buildObjectives(sortie);
  objectiveAt = 0; score = 0; sortieTime = 0;
  front = (sortie.weather === "front" || sortie.weather === "storm")
    ? { at: 0.42, decided: null, strength: sortie.wind } : null;
  const rng = seeded(isDaily && daily ? daily.seed : 5000 + index * 97);
  const kind = EVENT_KINDS[Math.floor(rng() * EVENT_KINDS.length)];
  event = { ...kind, x: (rng() * 2 - 1) * 480, z: 1800 + rng() * 2600,
            at: isDaily && daily ? daily.eventAt : 0.3 + rng() * 0.4,
            live: false, done: false, until: 0 };
  replay = []; replayPlay = null; bestMoment = "";
  juice.combo = 0;
  coach = index === 0 && !career.done.length
    ? "Coach: hold W to spool up, ↑ to rotate at 90 kt — Pip has your wing."
    : "";
  say(`Pip: ${sortie.name} over ${sortie.place}. ${objectives[0].label}, I'll mark the way.`);
  screen = "fly"; paused = false;
}

function currentObjective() { return objectives[objectiveAt] || null; }

function succeed(obj, note) {
  const doubleCombo = career.planeId === "ember" && career.upgrades.ember.includes(3);
  const { points, combo } = juice.chainSuccess(obj.points, doubleCombo);
  score += points;
  juice.burst(W / 2, H * 0.42, "#ffd166", 34, 240);
  juice.popup(W / 2, H * 0.34, `+${points}${combo > 1 ? `  COMBO x${combo}` : ""}`, "#ffe9a8", true);
  juice.shake(0.12);
  sound.chime(combo);
  bestMoment = `${obj.label} (+${points})`;
  if (note) say(note);
  if (combo >= 4) award(career, "Combo x4");
  if (combo >= 8) award(career, "Combo x8");
  objectiveAt++;
  const next = currentObjective();
  if (next) say(`Pip: ${next.label} — ${next.hint}.`);
}

function miss(obj, why) {
  const lost = juice.chainMiss();
  juice.popup(W / 2, H * 0.34, "MISSED", "#ff9a8a", true);
  juice.shake(0.3); sound.thud();
  say(`Pip: ${why}${lost > 1 ? ` Combo x${lost} gone.` : ""} Next job, keep flying.`);
  objectiveAt++;
}

function finishSortie() {
  const sortie = SORTIES[sortieIndex];
  const diff = difficultyOf(career);
  const fuelBonus = Math.round(f.fuel * 2.2);
  const hullBonus = Math.round(hullOf(f) * 1.6);
  let pay = Math.round((sortie.pay + score) * diff.pay) + fuelBonus + hullBonus;
  if (front?.decided === "divert") pay = Math.round(pay * 0.85);
  if (daily) { pay += 350; career.dailies++; award(career, "Daily Devotee"); daily = null; }
  career.coins += pay;
  if (!career.done.includes(sortieIndex)) career.done.push(sortieIndex);
  career.scores[sortieIndex] = Math.max(career.scores[sortieIndex] || 0, score + sortie.pay);
  career.sortie = Math.min(11, Math.max(career.sortie, sortieIndex + 1));
  career.parts = { ...f.parts };
  career.bestCombo = Math.max(career.bestCombo, juice.bestCombo);
  if (f.touchQuality === "greased") { career.cleanLandings++; award(career, "Soft Hands"); }
  if (sortie.weather === "storm" && front?.decided === "push") award(career, "Storm Rider");
  if (front?.decided === "divert") award(career, "Wise Divert");
  if (sortie.hour >= 21) award(career, "Night Owl");
  if (sortie.weather === "aurora") award(career, "Aurora Witness");
  if (sortie.kind === "mail" && sortie.weather === "snow") award(career, "Glacier Postman");
  if (sortie.kind === "slalom") award(career, "Canyon Dancer");
  if (career.done.length >= 12) {
    award(career, "Ember Champion");
    if (career.difficulty === 2) award(career, "Ace Season");
    if (hullOf(f) > 92) award(career, "Unbent Season");
    settled = true; screen = "board";
  }
  saveCareer(career);
  juice.popup(W / 2, H * 0.3, `SORTIE BANKED +${pay}c`, "#ffe9a8", true);
  say(`Pip: banked ${pay} coins (fuel +${fuelBonus}, hull +${hullBonus}). Hangar's open, season rolls on.`, 7);
  coach = "Enter: next sortie · H hangar · J season map · L leaderboard";
}

function checkObjectives() {
  const obj = currentObjective();
  if (!obj || f.crashed) return;
  const dist = Math.hypot(obj.x - f.x, obj.z - f.z);
  obj.dist = dist;
  if (obj.kind === "ring" || obj.kind === "gate") {
    if (Math.abs(f.z - obj.z) < 46 && Math.abs(f.x - obj.x) < 74 && Math.abs(f.y - obj.y) < 62) {
      award(career, "Ring Threader");
      succeed(obj, "Pip: clean through the ring!");
    } else if (f.z > obj.z + 260) miss(obj, "Ring slipped past.");
  } else if (obj.kind === "drop") {
    if (f.crate?.done) {
      const err = Math.hypot(f.crate.x - obj.x, f.crate.z - obj.z);
      const forgiving = career.upgrades[career.planeId].includes(3) && career.planeId === "sparrow";
      if (err < (forgiving ? 190 : 130)) {
        if (err < 45) award(career, "Dead Centre Drop");
        succeed(obj, `Pip: crate down ${Math.round(err)} m from the tents. Camp eats tonight.`);
      } else miss(obj, `Crate landed ${Math.round(err)} m wide.`);
      f.crate = null;
    } else if (f.z > obj.z + 900 && f.crates === 0) miss(obj, "Out of crates.");
  } else if (obj.kind === "photo") {
    if (f.z > obj.z + 700) miss(obj, "Tower's behind us, no photo.");
  } else if (obj.kind === "land") {
    if (f.landed && f.speed < 4) {
      succeed(obj, f.touchQuality === "greased" ? "Pip: greased it. Butter wouldn't melt."
                                                 : "Pip: down and rolling. That counts.");
      finishSortie();
    }
  }
}

function checkEventAndFront(dt) {
  const progress = clamp(f.z / 6100, 0, 1);
  if (front && !front.decided && progress > front.at && f.airborne) {
    front.deciding = true; paused = true;
  }
  if (event && !event.live && !event.done && progress > event.at) {
    event.live = true; event.until = sortieTime + 42;
    say(event.call, 6); juice.shake(0.15);
  }
  if (event?.live) {
    if (sortieTime > event.until) {
      event.live = false; event.done = true;
      say("Pip: window closed on that call. Season keeps moving.");
    } else if (Math.hypot(event.x - f.x, event.z - f.z) < 210 && f.y < 190) {
      event.live = false; event.done = true; career.eventsWon++;
      score += event.bonus;
      juice.burst(W / 2, H * 0.4, "#ff9ecb", 40, 260);
      juice.popup(W / 2, H * 0.32, `${event.label} +${event.bonus}`, "#ffc4dd", true);
      say(`Pip: marked it! +${event.bonus}. That's why you keep me around.`);
      award(career, "Pip's Favourite");
      saveCareer(career);
    }
  }
}

function takePhoto() {
  career.photos++; sound.shutter(); juice.hitFlash();
  if (career.photos >= 6) award(career, "Photo Artist");
  award(career, "Shutterbug");
  const obj = currentObjective();
  if (obj?.kind === "photo" && Math.hypot(obj.x - f.x, obj.z - f.z) < 520 && f.y < 210) {
    succeed(obj, "Pip: framed like a postcard. Tower keeper waves back.");
  } else {
    juice.popup(W / 2, H * 0.36, `📷 ${PHOTO_FILTERS[filterIndex]}`, "#ffffff");
  }
  saveCareer(career);
}

const input = () => ({
  throttle: (keys.has("w") ? 1 : 0) - (keys.has("s") ? 1 : 0),
  bank: (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0),
  pitch: (keys.has("arrowup") ? 1 : 0) - (keys.has("arrowdown") ? 1 : 0),
});

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  const sortie = SORTIES[sortieIndex];
  const diff = difficultyOf(career);

  if (screen === "fly" && !paused && !replayPlay && !SHOT) {
    sortieTime += dt;
    const wind = (sortie.wind + (daily?.windBoost || 0)) * diff.wind *
                 (front?.decided === "push" ? 1.8 : 1);
    stepFlight(f, input(), dt, { wind, damageScale: diff.damage });
    if (front?.decided === "push" && Math.random() < dt * 0.5) {
      const part = ["left wing", "right wing", "tail"][Math.floor(Math.random() * 3)];
      f.parts[part] = clamp(f.parts[part] - 2.5, 0, 100);
      juice.shake(0.35); say("Pip: hail! Something just bent — check damage in extras (N).", 3);
    }
    if (f.crashed && !f.crashTold) {
      f.crashTold = true; juice.shake(0.9); juice.hitFlash(); sound.thud();
      juice.burst(W / 2, H * 0.62, "#ff8a5c", 60, 300);
      coach = `${f.crashed} Press R to refly the sortie.`;
      career.parts = { ...f.parts }; saveCareer(career);
    }
    if (f.landed && f.speed >= 4) f.speed = Math.max(0, f.speed - dt * 9); // braking roll
    checkObjectives();
    checkEventAndFront(dt);
    if (sortieIndex === 0 && coach && f.airborne && f.y > 90) {
      coach = "Coach: A/D banks into a turn — line up the amber ring.";
      if (objectiveAt > 0) coach = "";
    }
    replay.push({ x: f.x, z: f.z, y: f.y, heading: f.heading, bank: f.bank,
                  pitch: f.pitch, throttle: f.throttle, speed: f.speed });
    if (replay.length > 60 * 240) replay.shift();
    sound.update(f, sortie.hour > 20 || sortie.hour < 5.6 ? "night"
                    : sortie.weather === "storm" || sortie.weather === "front" ? "storm" : "day");
  }
  juice.update(dt);
  draw(sortie);
  requestAnimationFrame(frame);
}

function draw(sortie) {
  ctx.save();
  const shake = juice.shakeOffset();
  ctx.translate(shake.x, shake.y);
  const view = replayPlay ? replayPlay.state : f;
  drawScene(ctx, W, H, view, sortie, {
    objective: screen === "fly" ? currentObjective() : null,
    event: event?.live ? event : null,
    labels: screen === "fly",
  });

  if (!cockpit && screen === "fly") {
    // Pip holds station on the right wing, bobbing in your wake.
    pip.bob += 0.016;
    const pipX = W * 0.755 + Math.sin(pip.bob * 0.9) * 9 - view.bank * 60;
    const pipY = H * 0.475 + Math.sin(pip.bob * 1.7) * 10 + view.pitch * 30;
    drawPlane(ctx, pipX, pipY, 138, view.bank * 0.85 + Math.sin(pip.bob) * 0.05,
              view.pitch, PIP_LIVERY, { throttle: view.throttle, label: "Pip · wingman" });
    const planeY = H * 0.675 + view.pitch * 46;
    drawPlane(ctx, W / 2, planeY, 302, view.bank, view.pitch,
              LIVERIES[career.livery], { throttle: view.throttle });
  } else if (screen === "fly") {
    drawCockpit(view);
  }
  juice.draw(ctx, W, H, view.speed / 68, view.stall);
  ctx.restore();

  if (photoMode) { applyPhotoFilter(ctx, W, H, PHOTO_FILTERS[filterIndex]); drawPhotoFrame(ctx, W, H, PHOTO_FILTERS[filterIndex]); }
  if (replayPlay) {
    ctx.fillStyle = "rgba(10,14,24,0.8)";
    ctx.beginPath(); ctx.roundRect(W / 2 - 330, 18, 660, 42, 21); ctx.fill();
    ctx.fillStyle = "#ffe9a8"; ctx.font = "700 17px 'Avenir Next',sans-serif"; ctx.textAlign = "center";
    ctx.fillText(`🎬 REPLAY · best moment: ${bestMoment || "—"} · Esc exits`, W / 2, 45);
  }

  const obj = currentObjective();
  if (screen === "fly") drawHud(ctx, W, H, view, {
    sortieName: `${sortieIndex + 1}. ${sortie.name}`, place: sortie.place,
    objective: obj ? { ...obj, dist: obj.dist ?? Math.hypot(obj.x - view.x, obj.z - view.z) } : null,
    coins: career.coins, sortieNo: sortieIndex + 1,
    difficulty: difficultyOf(career).name, score, combo: juice.combo,
    windLabel: `${(sortie.wind * difficultyOf(career).wind).toFixed(1)} m/s ${sortie.weather}`,
    radio: performance.now() < radioUntil ? radio : "",
    coach: screen === "fly" ? coach : "",
  });

  if (front?.deciding) drawFrontChoice(ctx, W, H,
    { strength: front.strength, hull: hullOf(f), fuel: f.fuel / f.fuelMax * 100 });
  if (screen === "hangar") drawHangar(ctx, W, H, career, { message: hangarMessage });
  if (screen === "season") drawSeason(ctx, W, H, career);
  if (screen === "medals") drawMedals(ctx, W, H, career);
  if (screen === "board") drawBoard(ctx, W, H, career, settled);
  if (screen === "school") drawSchool(ctx, W, H);
  if (screen === "extras") drawExtras(ctx, W, H, career, {
    daily: dailyChallenge(), replayFrames: replay.length, bestMoment,
    filter: PHOTO_FILTERS[filterIndex], parts: f.parts, repairCost: repairCost(f),
  });
  if (paused && !front?.deciding && screen === "fly") {
    ctx.fillStyle = "rgba(8,10,18,0.55)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 52px 'Avenir Next',sans-serif"; ctx.textAlign = "center";
    ctx.fillText("PAUSED", W / 2, H / 2);
    ctx.font = "600 18px 'Avenir Next',sans-serif";
    ctx.fillText("P resumes · H hangar · J season · O flight school", W / 2, H / 2 + 40);
  }
}

function drawCockpit(view) {
  // Simple framed cockpit: pillars, glareshield, yoke that follows bank.
  ctx.fillStyle = "#1c2029";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.58); ctx.lineTo(W * 0.2, H * 0.72);
  ctx.lineTo(W * 0.8, H * 0.72); ctx.lineTo(W, H * 0.58); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#262c3a"; ctx.fillRect(W * 0.2, H * 0.72, W * 0.6, 10);
  ctx.save(); ctx.translate(W / 2, H * 0.88); ctx.rotate(view.bank * 0.8);
  ctx.strokeStyle = "#3a4152"; ctx.lineWidth = 13; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-86, 0); ctx.lineTo(86, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 52); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#ffd166"; ctx.font = "700 14px 'Avenir Next',sans-serif"; ctx.textAlign = "center";
  ctx.fillText("COCKPIT · C for chase view", W / 2, H * 0.7);
}

function toggleScreen(name) { screen = screen === name ? "fly" : name; }

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  sound.wake();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
  keys.add(key === " " ? "space" : key);

  if (front?.deciding) {
    if (key === "d" || key === "g") {
      front.decided = key === "d" ? "divert" : "push";
      front.deciding = false; paused = false;
      say(key === "d" ? "Pip: diverting around the squall. Smart, if slower."
                      : "Pip: pushing through?! Alright — hold her steady, I'll call gusts.", 5);
      if (key === "d") { f.x += 260; score = Math.max(0, score - 60); }
    }
    return;
  }
  if (replayPlay && key === "escape") { replayPlay = null; return; }

  switch (key) {
    case "h": toggleScreen("hangar"); break;
    case "j": toggleScreen("season"); break;
    case "k": toggleScreen("medals"); break;
    case "l": toggleScreen("board"); break;
    case "o": toggleScreen("school"); break;
    case "n": toggleScreen("extras"); break;
    case "p": paused = !paused; break;
    case "m": say(sound.toggleMute() ? "Pip: radio quiet. (muted)" : "Pip: back on frequency."); break;
    case "c": cockpit = !cockpit; break;
    case "r": startSortie(sortieIndex); break;
    case "b":
      if (screen === "hangar") {
        career.livery = (career.livery + 1) % LIVERIES.length;
        hangarMessage = `Livery: ${LIVERIES[career.livery].name}`; saveCareer(career);
      } else photoMode = !photoMode;
      break;
    case "v": filterIndex = (filterIndex + 1) % PHOTO_FILTERS.length; break;
    case "f": if (screen === "fly") takePhoto(); break;
    case " ":
      if (screen === "fly" && dropCrate(f)) say("Pip: crate away — chute's blooming.");
      break;
    case "x":
      if (screen === "hangar") {
        career.difficulty = (career.difficulty + 1) % 3; saveCareer(career);
        hangarMessage = `Difficulty: ${difficultyOf(career).name}`;
      }
      break;
    case "t":
      if (screen === "hangar" || screen === "extras") {
        const cost = repairCost(f);
        if (cost === 0) hangarMessage = "Airframe already perfect.";
        else if (career.coins >= cost) {
          career.coins -= cost; repairAll(f); career.parts = { ...f.parts };
          award(career, "Hangar Regular"); saveCareer(career);
          hangarMessage = `Repaired every part for ${cost}c.`;
        } else hangarMessage = `Repair needs ${cost}c — fly a sortie first.`;
      }
      break;
    case "y":
      if (screen === "extras") {
        daily = dailyChallenge();
        startSortie(daily.sortie, true);
        say(`Pip: ${daily.label}. Same sky for everyone today — make it count.`, 6);
      }
      break;
    case "u":
      if (screen === "extras" && replay.length > 90) {
        career.replaysWatched++; award(career, "Replay Star"); saveCareer(career);
        screen = "fly";
        replayPlay = { at: 0, state: { ...f, ...replay[0], stall: false } };
        const timer = setInterval(() => {
          if (!replayPlay) { clearInterval(timer); return; }
          replayPlay.at += 2;
          if (replayPlay.at >= replay.length) { replayPlay = null; clearInterval(timer); return; }
          replayPlay.state = { ...f, ...replay[replayPlay.at], stall: false };
        }, 33);
      }
      break;
    case "enter":
      if (settled && screen === "board") {
        Object.assign(career, { done: [], scores: [], sortie: 0, parts: null });
        settled = false; saveCareer(career); startSortie(0);
      } else if (screen === "season" || screen === "fly") {
        startSortie(Math.min(11, career.sortie));
      }
      break;
    case "1": case "2": case "3": {
      if (screen !== "hangar") break;
      const plane = ["sparrow", "kestrel", "ember"][Number(key) - 1];
      if (career.owned.includes(plane)) { career.planeId = plane; hangarMessage = `Now flying ${planeOf(career).name}.`; }
      else hangarMessage = buyPlane(career, plane) ? `Bought ${planeOf(career).name}!` : "Not enough coins yet.";
      saveCareer(career);
      break;
    }
    case "q": case "w": case "e": {
      if (screen !== "hangar") break;
      const idx = "qwe".indexOf(key);
      hangarMessage = buyUpgrade(career, career.planeId, idx)
        ? `Fitted: ${planeOf(career).upgrades[idx].name}` : "Already fitted or too dear.";
      saveCareer(career);
      break;
    }
    // R doubles as 4th upgrade in the hangar; restart only while flying.
  }
  if (key === "r" && screen === "hangar") {
    hangarMessage = buyUpgrade(career, career.planeId, 3)
      ? `Fitted: ${planeOf(career).upgrades[3].name}` : "Already fitted or too dear.";
    saveCareer(career);
  }
});
window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  keys.delete(key === " " ? "space" : key);
});

// Mouse drag steers: horizontal drag banks, vertical drag pitches.
let drag = null;
canvas.addEventListener("pointerdown", (e) => { sound.wake(); drag = { x: e.clientX, y: e.clientY }; });
window.addEventListener("pointerup", () => { drag = null; keys.delete("d"); keys.delete("a");
  keys.delete("arrowup"); keys.delete("arrowdown"); });
window.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  keys.delete("d"); keys.delete("a"); keys.delete("arrowup"); keys.delete("arrowdown");
  if (dx > 26) keys.add("d"); if (dx < -26) keys.add("a");
  if (dy < -26) keys.add("arrowup"); if (dy > 26) keys.add("arrowdown");
});

// Screenshot / demo hooks: ?shot=cover|season|hangar|extras|board|school|medals|storm
// stages a deterministic frame so renders show the real game, not a mock.
function stageShot(name) {
  const stage = (index, place) => {
    startSortie(index);
    Object.assign(f, place);
    f.airborne = true;
  };
  if (name === "cover") stage(0, { x: 40, z: 980, y: 132, speed: 42, throttle: 0.78, bank: 0.24, pitch: 0.1 });
  if (name === "storm") { stage(9, { x: -60, z: 2100, y: 170, speed: 46, throttle: 0.85, bank: -0.3, pitch: 0.05 });
    front = { at: 0, decided: "push", strength: 4.6 }; }
  if (name === "season") { stage(4, { x: 0, z: 900, y: 150, speed: 40, throttle: 0.7 });
    career.done = [0, 1, 2, 3]; career.sortie = 4; screen = "season"; }
  if (name === "hangar") { stage(2, { x: 0, z: 700, y: 140, speed: 38, throttle: 0.65 });
    career.coins = 3250; career.done = [0, 1, 2, 3]; career.sortie = 4; screen = "hangar"; }
  if (name === "extras") { stage(6, { x: 80, z: 1600, y: 160, speed: 41, throttle: 0.72, bank: 0.18 });
    f.parts["left wing"] = 62; f.parts.gear = 48; screen = "extras"; bestMoment = "Photo pass by the fire tower (+450)"; }
  if (name === "board") { stage(11, { x: 0, z: 2400, y: 180, speed: 44, throttle: 0.8 });
    career.done = [0,1,2,3,4,5,6,7,8,9,10,11];
    career.scores = SORTIES.map((s) => Math.round(s.pay * 1.28)); settled = true; screen = "board"; }
  if (name === "school") { stage(0, { x: 0, z: 600, y: 120, speed: 36, throttle: 0.6 }); screen = "school"; }
  if (name === "medals") { stage(5, { x: 0, z: 1100, y: 150, speed: 40, throttle: 0.7 });
    career.medals = ["First Wings","Ring Threader","Soft Hands","Shutterbug","Combo x4","Storm Rider","Night Owl","Aurora Witness"];
    screen = "medals"; }
  coach = ""; radio = ""; radioUntil = 0;
}

const SHOT = new URLSearchParams(location.search).get("shot");
startSortie(sortieIndex);
if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);
