// missions.js — 12 sorties, each a different kind of flying (v9).
// Every sortie profile changes the actual route geometry, wind,
// gust tempo, visibility, scoring thresholds and pace target —
// not just the label. Terrain/rhythm strings mirror career.js
// SORTIES (a node check asserts they stay in sync).

import { VALLEY, groundHeight, stripAt } from "./terrain.js";

// ring:[x,y,z,radius] dropR/photoR/photoAlt in metres, wind m/s,
// gust = gust oscillation tempo, vis 0..1 visibility, par seconds.
export const PROFILES = [
 {terrain:"Kestrel meadow",rhythm:"calm opener",wind:0,gust:0.4,ring:[330,300,2550,68],dropR:165,photoR:400,photoAlt:185,pts:1,vis:1,precip:"none",par:300,
  jobs:["Thread the beacon ring","Drop supplies on the camp","Low photo pass at the fire tower","Land on the far strip"]},
 {terrain:"Lake Sorrow shore",rhythm:"gentle build",wind:1.8,gust:0.5,ring:[-420,330,2400,62],dropR:150,photoR:380,photoAlt:175,pts:1.05,vis:0.95,precip:"none",par:290,
  jobs:["Climb over Lake Sorrow","Lake-breeze supply drop","Shoreline photo pass","Breeze landing on the far strip"]},
 {terrain:"Pinewatch ridge",rhythm:"thermal bumps",wind:2.6,gust:0.85,ring:[640,420,2750,58],dropR:145,photoR:360,photoAlt:160,pts:1.1,vis:0.92,precip:"none",par:285,
  jobs:["Ride the ridge thermal ring","Ridge camp supply drop","Fire-tower photo, low and slow","Thermal-sink strip landing"]},
 {terrain:"Northlight night field",rhythm:"night precision",wind:1.2,gust:0.45,ring:[180,360,2600,66],dropR:155,photoR:420,photoAlt:225,pts:1.15,vis:0.8,precip:"none",par:300,
  jobs:["Thread the lit night ring","Night medical drop","Lit-tower photo pass","Night landing, edge lights only"]},
 {terrain:"Heron Marsh fog",rhythm:"low-visibility search",wind:2.0,gust:0.5,ring:[-260,300,2350,86],dropR:160,photoR:310,photoAlt:150,pts:1.2,vis:0.42,precip:"mist",par:320,
  jobs:["Find the fog ring by bearing","Radar-guided marsh drop","Fog photo pass, close in","Fog landing on the far strip"]},
 {terrain:"Far Strip low cloud",rhythm:"ILS precision",wind:3.2,gust:0.6,ring:[120,320,3300,46],dropR:140,photoR:350,photoAlt:155,pts:1.25,vis:0.62,precip:"mist",par:280,
  jobs:["ILS gate ring, on the needle","Low-cloud supply drop","Cloud-base photo pass","ILS precision landing"]},
 {terrain:"Gale Saddle storm",rhythm:"storm peak",wind:5.4,gust:1.05,ring:[520,430,2900,56],dropR:135,photoR:340,photoAlt:150,pts:1.35,vis:0.55,precip:"rain",par:300,
  jobs:["Squall-front ring, hold the line","Storm supply drop","Rain-streaked photo pass","Crosswind storm landing"]},
 {terrain:"Glacier Mail Post",rhythm:"ice-glare climb",wind:2.4,gust:0.55,ring:[-180,540,3000,60],dropR:145,photoR:390,photoAlt:200,pts:1.3,vis:0.85,precip:"snow",par:310,
  jobs:["High glacier mail ring","Snowfield mail drop","Ice-glare photo pass","Icy strip landing, gentle"]},
 {terrain:"Cinder Canyon",rhythm:"canyon slalom",wind:4.2,gust:1.2,ring:[-560,215,2450,44],dropR:130,photoR:330,photoAlt:140,pts:1.4,vis:0.9,precip:"dust",par:265,
  jobs:["Canyon slalom gate, low","Canyon camp drop","Canyon-wall photo pass","Gusty canyon-exit landing"]},
 {terrain:"Dawn Patrol Ridge",rhythm:"fast intercept",wind:2.8,gust:0.7,ring:[760,390,2250,54],dropR:140,photoR:370,photoAlt:165,pts:1.35,vis:0.94,precip:"none",par:245,
  jobs:["Dawn intercept ring, pace on","Patrol supply drop","First-light photo pass","Brisk dawn landing"]},
 {terrain:"Aurora Observatory",rhythm:"aurora survey",wind:1.6,gust:0.4,ring:[260,470,2850,64],dropR:150,photoR:440,photoAlt:240,pts:1.4,vis:0.82,precip:"none",par:315,
  jobs:["Aurora survey ring","Observatory night drop","Aurora photo pass, wide frame","Aurora night landing"]},
 {terrain:"Ember Pass finale",rhythm:"crosswind finale",wind:4.8,gust:0.95,ring:[420,460,3100,42],dropR:118,photoR:320,photoAlt:135,pts:1.55,vis:0.78,precip:"dust",par:275,
  jobs:["Ember Pass finale ring","Finale camp drop, tight zone","Ember photo pass, low","Ember Pass crosswind landing"]},
];

export function profileFor(lap) {
  return PROFILES[Math.min(11, Math.max(0, lap - 1))];
}

export function buildRoute(lap) {
  const p = profileFor(lap);
  const shift = ((lap * 137) % 5 - 2) * 60;
  const pts = (base) => Math.round(base * p.pts);
  return [
    {
      id: "ring", title: p.jobs[0],
      detail: `${p.terrain} · ${p.rhythm} · ring radius ${p.ring[3]} m`,
      x: p.ring[0] + shift, y: p.ring[1], z: p.ring[2], radius: p.ring[3],
      missZ: p.vis < 0.6 ? 560 : p.rhythm.includes("slalom") ? 320 : 440,
      points: pts(300),
    },
    {
      id: "drop", title: p.jobs[1],
      detail: `Space releases the crate. Scoring zone ${p.dropR} m — lead the camp.`,
      x: VALLEY.camp.x, y: groundHeight(VALLEY.camp.x, VALLEY.camp.z), z: VALLEY.camp.z,
      radius: p.dropR, points: pts(400),
    },
    {
      id: "photo", title: p.jobs[2],
      detail: `Within ${p.photoR} m and under ${p.photoAlt} m above ground, then press F.`,
      x: VALLEY.fireTower.x, y: groundHeight(VALLEY.fireTower.x, VALLEY.fireTower.z),
      z: VALLEY.fireTower.z, radius: p.photoR, alt: p.photoAlt, points: pts(350),
    },
    {
      id: "land", title: p.jobs[3],
      detail: `Slow, wings level, gentle sink. Par ${p.par} s for the sortie.`,
      x: VALLEY.farStrip.x, y: 92, z: VALLEY.farStrip.z, radius: 520,
      points: pts(450),
    },
  ];
}

export class Sortie {
  constructor(lap = 1, score = 0) {
    this.lap = lap;
    this.score = score;
    this.profile = profileFor(lap);
    this.route = buildRoute(lap);
    this.index = 0;
    this.done = [];
    this.banner = "";
    this.bannerUntil = 0;
    this.startedAt = null; // set from the game clock on first update
    this.combo = 0; this.bestCombo = 0; this.lastGain = 0; this.lastLabel = "";
    // v9: wind + gust tempo come from the sortie profile (sawtooth
    // across the season: calm opener, storm/canyon peaks, breathers).
    this.wind = this.profile.wind;
  }

  get current() {
    return this.route[this.index] || null;
  }

  distanceTo(p) {
    const m = this.current;
    if (!m) return 0;
    return Math.hypot(p.x - m.x, p.z - m.z);
  }

  bearingTo(p) {
    const m = this.current;
    if (!m) return 0;
    const deg = (Math.atan2(m.x - p.x, m.z - p.z) * 180) / Math.PI;
    return ((deg % 360) + 360) % 360;
  }

  announce(text, now) {
    this.banner = text;
    this.bannerUntil = now + 4.2;
  }

  // Pace bonus: finishing a job ahead of its par split pays up to
  // +40, so fast sorties (dawn intercept) reward tempo, not just
  // completion. Deterministic from the game clock.
  paceBonus(now) {
    if (this.startedAt === null) return 0;
    const split = (this.profile.par * (this.index + 1)) / this.route.length;
    const elapsed = now - this.startedAt;
    return elapsed < split ? Math.round(40 * (1 - elapsed / split)) : 0;
  }

  complete(points, now, label) {
    const m = this.current;
    const pace = this.paceBonus(now);
    this.done.push(m.id);
    this.combo += 1; this.bestCombo = Math.max(this.bestCombo, this.combo);
    const gained = Math.round(points * (1 + 0.25 * (this.combo - 1))) + pace;
    this.lastGain = gained; this.lastLabel = label;
    this.score += gained;
    this.index += 1;
    this.announce(
      `${label}  +${gained}${pace ? ` (pace +${pace})` : ""}${this.combo > 1 ? `  COMBO x${this.combo}` : ""}`,
      now);
  }
  miss(id, now, label) { this.combo = 0; this.done.push(id); this.index += 1; this.announce(label, now); }

  // Feed flight events plus a photo request; returns true when the whole
  // sortie is finished and the plane is parked on the far strip.
  update(p, events, photoPressed, now) {
    if (this.startedAt === null) this.startedAt = now;
    const m = this.current;
    if (!m) return true;
    if (m.id === "ring" && p.airborne) {
      const through = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z);
      if (through <= m.radius) this.complete(m.points, now, "Ring threaded clean");
      else if (p.z > m.z + m.missZ) {
        this.miss("ring-missed", now, "Ring missed — the valley keeps its secrets");
      }
    } else if (m.id === "drop") {
      if (events.includes("crate-hit")) {
        const bonus = Math.max(0, Math.min(150, Math.round(m.radius - p.crate.miss)));
        this.complete(m.points + bonus, now, `Crate down ${Math.round(p.crate.miss)} m from the tents`);
      } else if (events.includes("crate-miss")) {
        this.miss("drop-missed", now, `Crate landed ${Math.round(p.crate.miss)} m out — a long walk for someone`);
      }
    } else if (m.id === "photo") {
      const dist = this.distanceTo(p);
      const agl = p.y - groundHeight(p.x, p.z);
      if (photoPressed && p.airborne) {
        if (dist <= m.radius && agl <= m.alt) {
          const framing = Math.round(120 * (1 - dist / m.radius));
          this.complete(m.points + framing, now, "Photo pass framed and sharp");
        } else if (dist <= m.radius) {
          this.announce(`Too high — this pass wants under ${m.alt} m`, now);
        } else {
          this.announce("Too far — get the tower in the frame first", now);
        }
      } else if (p.z > m.z + 900) {
        this.miss("photo-missed", now, "The tower slid past unphotographed");
      }
    } else if (m.id === "land") {
      const onStrip = stripAt(p.x, p.z) === VALLEY.farStrip;
      if (!p.airborne && onStrip && p.speed < 9 && events.length >= 0) {
        const gentle = Math.max(0, 160 - Math.round((100 - p.hull) * 2));
        const fuelBonus = Math.round(p.fuel * 1.5);
        this.complete(m.points + gentle + fuelBonus, now, "Down and parked — crew is already running");
        return true;
      }
    }
    return this.index >= this.route.length;
  }
}
