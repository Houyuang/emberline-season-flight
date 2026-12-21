// Season definition: twelve sorties, each with its own terrain, light,
// wind, visibility and reward curve. Calm opener, storm peak, hard finale.
export const SORTIES = [
  { name: "First Light Rings", place: "Kestrel Valley", terrain: "valley", time: "dawn", wind: 0.6, gust: 0.4, vis: 1.0, ring: 86, drop: 165, photo: 135, par: 95, pay: 300, precip: "none" },
  { name: "Lake Sorrow Airdrop", place: "Lake Sorrow", terrain: "lake", time: "noon", wind: 1.1, gust: 0.7, vis: 1.0, ring: 78, drop: 155, photo: 150, par: 100, pay: 380, precip: "none" },
  { name: "Pinewatch Survey", place: "Pinewatch Tower", terrain: "forest", time: "noon", wind: 1.6, gust: 1.0, vis: 0.9, ring: 72, drop: 148, photo: 170, par: 105, pay: 460, precip: "none" },
  { name: "Night Medical Run", place: "Northlight Field", terrain: "plain", time: "night", wind: 1.2, gust: 0.8, vis: 0.65, ring: 80, drop: 150, photo: 160, par: 110, pay: 560, precip: "none" },
  { name: "Heron Marsh Search", place: "Heron Marsh", terrain: "marsh", time: "fog", wind: 0.9, gust: 0.5, vis: 0.45, ring: 92, drop: 142, photo: 190, par: 115, pay: 640, precip: "fog" },
  { name: "ILS Approach Drill", place: "Northlight Field", terrain: "plain", time: "dusk", wind: 2.2, gust: 1.4, vis: 0.8, ring: 64, drop: 138, photo: 180, par: 105, pay: 720, precip: "none" },
  { name: "Gale Saddle Decision", place: "Gale Saddle", terrain: "pass", time: "storm", wind: 4.5, gust: 2.6, vis: 0.55, ring: 70, drop: 132, photo: 200, par: 120, pay: 900, precip: "rain" },
  { name: "Glacier Mail Route", place: "Whiteout Glacier", terrain: "glacier", time: "noon", wind: 2.8, gust: 1.6, vis: 0.85, ring: 62, drop: 128, photo: 210, par: 118, pay: 980, precip: "snow" },
  { name: "Canyon Slalom", place: "Redwall Canyon", terrain: "canyon", time: "dusk", wind: 2.4, gust: 1.8, vis: 0.9, ring: 52, drop: 124, photo: 220, par: 112, pay: 1060, precip: "dust" },
  { name: "Dawn Patrol", place: "Ember Coast", terrain: "coast", time: "dawn", wind: 3.0, gust: 1.7, vis: 0.95, ring: 58, drop: 122, photo: 225, par: 115, pay: 1140, precip: "none" },
  { name: "Aurora Night Flight", place: "Aurora Ridge", terrain: "ridge", time: "night", wind: 2.0, gust: 1.2, vis: 0.7, ring: 66, drop: 120, photo: 235, par: 122, pay: 1280, precip: "none" },
  { name: "Ember Pass Finale", place: "Ember Pass", terrain: "pass", time: "storm", wind: 3.6, gust: 2.2, vis: 0.75, ring: 48, drop: 118, photo: 240, par: 125, pay: 1500, precip: "rain" },
];

export const AIRCRAFT = [
  { id: "baidi", name: "Baidi Ember", role: "stealth strike", speed: 1.18, fuel: 0.92, armor: 1.0, paint: "#c8432b", accent: "#2b2f36" },
  { id: "yunlong", name: "Yunlong Twin", role: "heavy lifter", speed: 0.92, fuel: 1.25, armor: 1.3, paint: "#2e7f86", accent: "#e8c33a" },
  { id: "lieying", name: "Lieying Strike", role: "interceptor", speed: 1.32, fuel: 0.8, armor: 0.85, paint: "#5b4a8a", accent: "#d7dde8" },
];

export const UPGRADES = ["Engine", "Fuel Tank", "Landing Gear", "Avionics"];
export const UPGRADE_COST = [220, 180, 160, 200];

export const MEDALS = [
  "First Rings", "Lake Courier", "Tower Eye", "Night Medic", "Marsh Finder",
  "ILS Steady", "Storm Caller", "Glacier Post", "Canyon Thread", "Dawn Watch",
  "Aurora Wing", "Ember Champion", "Combo x4", "Combo x8", "Thermal Rider",
  "Rival Beater", "Photo Ace", "Soft Touch", "No Damage", "Ace Season",
  "Event Responder", "Daily Seed", "Hangar Baron", "Season Complete",
];

export const THERMALS = [
  { name: "Kestrel Thermal", x: -180, z: 1400 },
  { name: "Lake Breeze", x: 240, z: 2600 },
  { name: "Pinewatch Column", x: -320, z: 3800 },
  { name: "Marsh Updraft", x: 140, z: 5000 },
  { name: "Saddle Lift", x: -120, z: 6200 },
  { name: "Ember Rising", x: 300, z: 7400 },
];

export const RIVAL = { name: "Mara Voss", pace: 0.94, color: "#e8c33a" };
export const WINGMAN = { name: "Pip", color: "#37b8a6" };

export const LIVERIES = [
  ["Ember Red", "#c8432b"], ["Glacier Teal", "#2e9db0"], ["Aurora Violet", "#6a4fb0"],
  ["Rescue Yellow", "#e0a81c"], ["Night Mail Black", "#23262c"], ["Pinewatch Green", "#2f7a4a"],
];
