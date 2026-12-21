// main.js — wiring: input into the flight model, the model into the
// renderer and instruments, and sortie bookkeeping between laps.

import { newPlane, stepPlane } from "./flight.js";
import { Sortie } from "./missions.js";
import { Controls } from "./controls.js";
import { Scene } from "./scene.js";
import { drawHud } from "./hud.js";
import { Sound } from "./sound.js";
import { Juice } from "./juice.js";
import { VALLEY, groundHeight } from "./terrain.js";
import { Extras, drawExtrasHud, drawExtrasBoard, drawPhotoMode, THERMALS, thermalAt } from "./extras.js";
import { Career, drawHangar, drawSeason, drawMedals, drawStorm, drawCareerHud, drawBoard, drawTutorial, drawDayNight, drawCoach } from "./career.js";

const canvas = document.getElementById("sky");
const briefing = document.getElementById("briefing");
const launchButton = document.getElementById("launch");

const scene = new Scene(canvas);
const controls = new Controls(canvas);
const sound = new Sound();
const juice = new Juice();

let plane = newPlane();
let sortie = new Sortie(1, 0);
let mode = "chase";
let running = false;
let paused = false;
let message = "";
let messageUntil = 0;
let lastStamp = performance.now();
let clock = 0;
const career = new Career();
const extras = new Extras();
let screen = null; // hangar|season|medals|storm

// Screenshot staging: ?scene=cover|ring|drop|approach parks the game in
// a representative moment of real play, autopilot holding the pose.
// The renders are the game's own code, exactly as a player sees it.
const params = new URLSearchParams(location.search);
const shotScene = params.get("scene");
const shotSortie = Math.min(12, Math.max(1, parseInt(params.get("sortie") || "1", 10) || 1));
if (shotScene) {
  career.sortie = shotSortie; sortie = new Sortie(shotSortie, 0);
  briefing.classList.add("hidden");
  running = true;
  stageShot(shotScene);
}

function stageShot(name) {
  const set = (patch) => Object.assign(plane, patch);
  if (name === "cover") {
    // Banking toward the ring, valley and lake spread out below.
    sortie.index = 0;
    set({ x: 60, y: 268, z: 1650, heading: 0.16, pitch: 0.1, roll: -0.34,
      speed: 47, throttle: 0.78, airborne: true, fuel: 88, hull: 100, vertical: 4.6 });
    scene.camHeading = plane.heading;
    scene.camPitch = 0.03;
  } else if (name === "ring") {
    sortie.index = 0;
    const ring = sortie.route[0];
    set({ x: ring.x - 46, y: ring.y - 14, z: ring.z - 330, heading: 0.13,
      pitch: 0.12, roll: 0.3, speed: 52, throttle: 0.86, airborne: true,
      fuel: 81, hull: 100, vertical: 6.1 });
    scene.camHeading = plane.heading;
    scene.camPitch = 0.05;
  } else if (name === "drop") {
    sortie.index = 1;
    set({ x: VALLEY.camp.x + 380, y: groundHeight(VALLEY.camp.x, VALLEY.camp.z) + 215,
      z: VALLEY.camp.z - 680, heading: -0.44, pitch: -0.03, roll: 0.22,
      speed: 44, throttle: 0.62, airborne: true, fuel: 64, hull: 93, vertical: -1.4 });
    plane.crateDropped = true;
    plane.crate = {
      x: VALLEY.camp.x + 90, y: groundHeight(VALLEY.camp.x, VALLEY.camp.z) + 110,
      z: VALLEY.camp.z - 220, vx: 4, vz: 12, vy: -7, landed: false, miss: null,
    };
    scene.camHeading = plane.heading;
    scene.camPitch = -0.02;
  } else if (name === "approach") {
    // Cockpit on final for the far strip, instruments lit, runway ahead.
    sortie.index = 3;
    mode = "cockpit";
    set({ x: VALLEY.farStrip.x - 18, y: 92 + 84, z: VALLEY.farStrip.z - 980,
      heading: 0.05, pitch: -0.055, roll: 0.05, speed: 38, throttle: 0.34,
      airborne: true, fuel: 41, hull: 88, vertical: -2.1 });
    scene.camHeading = plane.heading;
    scene.camPitch = plane.pitch;
  }
  if (["hangar","season","medals","storm","board","tutorial","extras"].includes(name)) { screen=name; career.sortie=name==="board"?12:7; career.seasonScore=14860; career.coins=1450;
    career.upgrades[0]=[2,1,1,2]; career.damage={Engine:86,Wing:72,Tail:94,Gear:61,Tank:88,Avionics:97};
    [0,1,2,3,4,13,14].forEach(i=>career.done.add(i)); }
  for (let i = 0; i < 90; i++) extras.wingman.update(plane, 0, null);
  // Stage the live rival ahead-left and a thermal column in frame.
  Object.assign(extras.rival, { x: plane.x - 150, y: plane.y + 26, z: plane.z + 520, heading: plane.heading, roll: -0.3, pitch: 0.05, split: -4 });
  extras.thermal = { ...THERMALS[0], lift: 6.5 };
  extras.wingman.say("Pip: on your right wing, valley is clear", 0); extras.wingman.callUntil = 9999;
  sortie.score = [0, 340, 820, 1180][sortie.index] || 0;
  sortie.combo = sortie.index; if (sortie.index >= 2) juice.celebrate(canvas.width, canvas.height, "", [0,375,875,1250][sortie.index], sortie.index);
}

function startSortie(lap, score) {
  plane = newPlane();
  sortie = new Sortie(lap, score);
  message = "";
  scene.camHeading = 0;
  scene.camPitch = 0;
}

launchButton.addEventListener("click", () => {
  briefing.classList.add("hidden");
  running = true;
  sound.start();
  sound.chime("click");
});

function handleEvents(events, now) {
  for (const event of events) {
    if (event === "takeoff") {
      sortie.announce("Airborne — climb for the ring", now);
      sound.chime("good", sortie.combo + 1); juice.burst(canvas.width/2, canvas.height*0.55, 18, "#cfe8ff", 0.7);
    } else if (event === "stall") {
      sound.chime("bad"); juice.hit(1);
    } else if (event === "crate-away") {
      sortie.announce("Crate away — watch the parachute", now);
      sound.chime("click");
    } else if (event === "crate-hit") {
      sound.chime("good", sortie.combo + 1);
    } else if (event === "crate-miss") {
      sound.chime("bad");
    } else if (event === "firm-landing") {
      sortie.announce(`Firm arrival — ${career.hurt(14,"Gear")} damaged, repair in hangar (H)`, now);
      sound.chime("bad"); juice.hit(3); juice.burst(canvas.width/2, canvas.height*0.72, 34, "#d8c9a8", 1);
    } else if (event === "crash") {
      message = `${plane.crashReason}  Press R to fly again.`;
      messageUntil = now + 9999;
      sound.chime("bad"); juice.hit(3);
    } else if (event === "landing") { juice.hit(1); juice.burst(canvas.width/2, canvas.height*0.74, 20, "#e8dcc0", 0.8); }
  }
}

function frame(stamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!paused) clock += dt;
  const now = clock;

  if (controls.take("c")) {
    mode = mode === "chase" ? "cockpit" : "chase";
    sound.chime("click");
  }
  if (controls.take("p")) paused = !paused;
  if (controls.take("m")) sound.toggleMute();
  if (controls.take("h")) screen = screen==="hangar"?null:"hangar";
  if (controls.take("j")) screen = screen==="season"?null:"season";
  if (controls.take("k")) screen = screen==="medals"?null:"medals";
  if (controls.take("l")) screen = screen==="board"?null:"board";
  if (controls.take("o")) screen = screen==="tutorial"?null:"tutorial";
  if (controls.take("n")) screen = screen==="extras"?null:"extras";
  if (controls.take("b")) { if (screen==="hangar") extras.cycleLivery(); else extras.photoMode=!extras.photoMode; }
  if (controls.take("v") && extras.photoMode) extras.photoFilter=(extras.photoFilter+1)%4;
  if (screen==="hangar") { for (let i=0;i<3;i++) if (controls.take(String(i+1))) career.aircraft=i;
    if (controls.take("u")) career.buy(career.upgrades[career.aircraft].findIndex(v=>v<3));
    if (controls.take("t")) career.repair(); if (controls.take("x")) career.difficulty=(career.difficulty+1)%3; }
  if (career.sortie===7 && !career.decision && running && !shotScene) screen="storm";
  if (screen==="storm") { if (controls.take("d")) { career.divert(); screen=null; }
    if (controls.take("g")) { career.push(); career.hurt(12,"Wing"); screen=null; } }
  if (controls.take("r")) {
    startSortie(career.sortie, sortie.score);
    running = true;
    briefing.classList.add("hidden");
  }

  if (running && !paused && !shotScene) {
    const input = {
      throttleDelta: controls.throttleDelta,
      bank: controls.bank,
      pitch: controls.pitch,
      drop: controls.take(" "),
    };
    const photo = controls.take("f");
    if (photo) sound.chime("shutter");
    const events = stepPlane(plane, input, dt);
    handleEvents(events, now);
    plane.wind = sortie.wind + career.wind() * 0.35;
    plane.gustFreq = sortie.profile.gust;
    plane.dropRadius = sortie.route[1].radius;
    const beforeIdx = sortie.index;
    const finished = sortie.update(plane, events, photo, now);
    if (sortie.index > beforeIdx && sortie.lastGain > 0 && sortie.combo > 0) { juice.celebrate(canvas.width, canvas.height, "", sortie.lastGain, sortie.combo); sound.chime("good", sortie.combo); sortie.lastGain = 0; }
    if (finished && !plane.crashed && plane.speed < 9 && sortie.index >= sortie.route.length) {
      // Parked on the far strip: refuel, repair, next lap, shifted route.
      career.complete(sortie.score); const nextLap = career.sortie;
      const keptScore = sortie.score;
      startSortie(nextLap, keptScore);
      sortie.announce(`Sortie ${nextLap} — ${sortie.profile.terrain}, ${sortie.profile.rhythm}`, now);
      sound.chime("good");
    }
    extras.wingman.update(plane, now, extras.events.active);
    if (extras.rival.sortieNo !== career.sortie) extras.rival.reset(career.sortie, sortie.profile.par);
    extras.rival.update(dt, sortie.route, plane);
    extras.thermal = thermalAt(plane);
    if (extras.thermal) { plane.y += extras.thermal.lift * dt; plane.vertical += extras.thermal.lift * dt * 0.6; extras.thermalTime += dt; }
    const answered = extras.events.update(now, plane.speed < 20 && !plane.airborne);
    if (answered) { sortie.score += answered.bonus; sortie.announce(`${answered.kind} answered +${answered.bonus}c`, now); }
    extras.replay.record(plane, now);
    sound.update(plane);
  } else if (shotScene) {
    // Hold the staged pose; only the clock (lights, smoke, prop) moves.
    plane.crate && !plane.crate.landed && (plane.crate.y -= dt * 2.2);
  }

  const sh = juice.shakeOffset(clock); scene.ctx.save(); scene.ctx.translate(sh.x, sh.y);
  scene.draw({ plane, sortie, mode, time: clock, dt: Math.max(dt, 1 / 240), wingman: extras.wingman, profile: sortie.profile, rival: extras.rival, thermals: THERMALS });
  scene.ctx.restore();
  drawDayNight(scene.ctx, canvas.width, canvas.height, career, clock);
  juice.draw(scene.ctx, canvas.width, canvas.height, dt, plane, clock);
  drawHud(scene.ctx, canvas.width, canvas.height, plane, sortie, {
    time: clock,
    mode,
    paused,
    message: now < messageUntil ? message : "",
  });
  drawCareerHud(scene.ctx, canvas.width, career);
  drawExtrasHud(scene.ctx, canvas.width, canvas.height, extras, now);
  if (extras.photoMode) drawPhotoMode(scene.ctx, canvas.width, canvas.height, extras);
  if (screen==="hangar") drawHangar(scene.ctx, canvas.width, canvas.height, career);
  if (screen==="season") drawSeason(scene.ctx, canvas.width, canvas.height, career);
  if (screen==="medals") drawMedals(scene.ctx, canvas.width, canvas.height, career);
  if (screen==="storm") drawStorm(scene.ctx, canvas.width, canvas.height, career);
  if (screen==="board") drawBoard(scene.ctx, canvas.width, canvas.height, career);
  if (screen==="tutorial") drawTutorial(scene.ctx, canvas.width, canvas.height, career);
  if (screen==="extras") drawExtrasBoard(scene.ctx, canvas.width, canvas.height, extras);
  if (!screen) drawCoach(scene.ctx, canvas.width, career, sortie.index);
  sound.setMood && sound.setMood(career.tod.includes("Night"), career.mission.weather.includes("Squall"));
  controls.endFrame();
}

requestAnimationFrame(frame);
