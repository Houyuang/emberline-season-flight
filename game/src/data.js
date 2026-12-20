// data.js — every table the season is built from. Pure data, no logic:
// twelve sorties, three airframes with four upgrades apiece, the medal
// wall, liveries, rivals, difficulties and the dynamic-event pool.

export const SORTIES = [
  { name: "First Light Run",    place: "Kestrel Valley",  kind: "rescue",  hour: 6.2,  weather: "clear",  pay: 420,  wind: 0.6 },
  { name: "Lake Sorrow Drop",   place: "Lake Sorrow",     kind: "drop",    hour: 8.0,  weather: "clear",  pay: 520,  wind: 1.1 },
  { name: "Gale Saddle Photo",  place: "Gale Saddle",     kind: "photo",   hour: 10.5, weather: "breeze", pay: 610,  wind: 2.0 },
  { name: "Pinewood Mail",      place: "Pinewood Strip",  kind: "mail",    hour: 12.0, weather: "clear",  pay: 640,  wind: 1.4 },
  { name: "Squall Front",       place: "Ember Narrows",   kind: "rescue",  hour: 14.5, weather: "front",  pay: 880,  wind: 3.4 },
  { name: "Canyon Slalom",      place: "Redwall Canyon",  kind: "slalom",  hour: 16.0, weather: "breeze", pay: 920,  wind: 1.8 },
  { name: "Dusk Patrol",        place: "Harbour Lights",  kind: "photo",   hour: 18.6, weather: "clear",  pay: 980,  wind: 1.2 },
  { name: "Glacier Mail",       place: "Whitefall Glacier", kind: "mail",  hour: 7.4,  weather: "snow",   pay: 1120, wind: 2.6 },
  { name: "Night Freight",      place: "Moonlit Basin",   kind: "drop",    hour: 21.5, weather: "clear",  pay: 1240, wind: 1.6 },
  { name: "Storm Divert",       place: "Thunder Shelf",   kind: "rescue",  hour: 15.2, weather: "storm",  pay: 1480, wind: 4.6 },
  { name: "Aurora Survey",      place: "Aurora Reach",    kind: "photo",   hour: 23.0, weather: "aurora", pay: 1620, wind: 0.9 },
  { name: "Ember Pass Finale",  place: "Ember Pass",      kind: "finale",  hour: 6.0,  weather: "front",  pay: 2400, wind: 3.0 },
];

export const AIRCRAFT = [
  { id: "sparrow", name: "Sparrow STOL",   blurb: "Slow, forgiving, lands on a postage stamp.",
    speed: 0.86, climb: 0.92, tank: 0.9,  hull: 0.9,  price: 0,
    upgrades: [
      { name: "Tundra tyres",    cost: 260, note: "softer rough arrivals" },
      { name: "Long-range tank", cost: 420, note: "+35% fuel" },
      { name: "Barn-door flaps", cost: 540, note: "slower stall" },
      { name: "Rescue winch",    cost: 760, note: "drop zone forgives more" },
    ] },
  { id: "kestrel", name: "Kestrel Tourer", blurb: "The season all-rounder. Balanced everywhere.",
    speed: 1.0, climb: 1.0, tank: 1.0, hull: 1.0, price: 1800,
    upgrades: [
      { name: "Turbo-normaliser", cost: 620, note: "climb holds at altitude" },
      { name: "Composite prop",   cost: 780, note: "+8% cruise" },
      { name: "De-ice boots",     cost: 690, note: "snow sorties bite less" },
      { name: "Glass cockpit",    cost: 940, note: "wind readout + photo frame" },
    ] },
  { id: "ember", name: "Emberline Racer",  blurb: "Fast, thirsty, allergic to firm landings.",
    speed: 1.22, climb: 1.14, tank: 0.82, hull: 0.84, price: 4200,
    upgrades: [
      { name: "Speed fairings",  cost: 980,  note: "+6% top end" },
      { name: "Carbon spar",     cost: 1240, note: "hull shrugs off g" },
      { name: "Drop tanks",      cost: 1100, note: "+45% fuel" },
      { name: "Afterburner trim", cost: 1680, note: "combo pays double" },
    ] },
];

export const PARTS = ["engine", "left wing", "right wing", "tail", "gear", "propeller"];

export const MEDALS = [
  "First Wings", "Ring Threader", "Soft Hands", "Dead Centre Drop", "Shutterbug",
  "Fuel Miser", "Storm Rider", "Wise Divert", "Night Owl", "Aurora Witness",
  "Combo x4", "Combo x8", "Unbent Season", "Hangar Regular", "Fleet Owner",
  "Fully Kitted", "Daily Devotee", "Photo Artist", "Replay Star", "Pip's Favourite",
  "Ace Season", "Glacier Postman", "Canyon Dancer", "Ember Champion",
].map((name, i) => ({ name, tier: i < 8 ? "bronze" : i < 17 ? "silver" : "gold" }));

export const LIVERIES = [
  { name: "Rescue Red",   body: "#c93a2e", trim: "#f4ead8", accent: "#7c1d14" },
  { name: "Glacier Teal", body: "#1f8a8c", trim: "#e8f6f4", accent: "#0d4d4f" },
  { name: "Harvest Gold", body: "#e0a51f", trim: "#3a2c10", accent: "#8a5f08" },
  { name: "Midnight",     body: "#2b3350", trim: "#cfd8ff", accent: "#12172b" },
  { name: "Pine Green",   body: "#2e6b3e", trim: "#f0e6c8", accent: "#173d22" },
  { name: "Violet Dusk",  body: "#6d3fa0", trim: "#ffe3f1", accent: "#3d1f63" },
];

export const RIVALS = [
  { name: "Mara Voss",   pace: 0.94 }, { name: "Theo Lind",  pace: 0.88 },
  { name: "June Park",   pace: 0.82 }, { name: "Old Bram",   pace: 0.76 },
  { name: "Sable Iwu",   pace: 0.70 }, { name: "Kit Harrow", pace: 0.63 },
];

export const DIFFICULTIES = [
  { name: "Cadet", wind: 0.6, pay: 0.85, damage: 0.6 },
  { name: "Pilot", wind: 1.0, pay: 1.0,  damage: 1.0 },
  { name: "Ace",   wind: 1.5, pay: 1.45, damage: 1.5 },
];

export const EVENT_KINDS = [
  { kind: "wildfire",  label: "Wildfire flare-up",  bonus: 380, call: "Pip: smoke column east — mark it with a low pass!" },
  { kind: "rescue",    label: "Rescue call",        bonus: 420, call: "Pip: mayday relay, camp below needs a drop now." },
  { kind: "hiker",     label: "Lost hiker",         bonus: 300, call: "Pip: mirror flash on the ridge — photo it to fix the spot." },
  { kind: "tailwind",  label: "Tailwind gift",      bonus: 180, call: "Pip: feel that? River of air, ride it home." },
];

// Deterministic little RNG so daily challenges and events agree everywhere.
export function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function daySeed(date = new Date()) {
  return date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
