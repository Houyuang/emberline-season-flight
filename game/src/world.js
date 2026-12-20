// world.js — the valley itself: a heightfield made of layered sines,
// named landmarks, and the sky's mood for every hour and weather.
// Coordinates: x east, z north, y up, all in metres. The valley floor
// runs along z; walls rise with |x|.

import { clamp, lerp } from "./data.js";

export const LANDMARKS = [
  { name: "Kestrel Strip",   x: 0,    z: 0,     kind: "strip" },
  { name: "Beacon Ring",     x: 120,  z: 1400,  kind: "ring" },
  { name: "Stranded Camp",   x: -260, z: 2600,  kind: "camp" },
  { name: "Fire Tower",      x: 340,  z: 3800,  kind: "tower" },
  { name: "Lake Sorrow",     x: -520, z: 4700,  kind: "lake" },
  { name: "Far Strip",       x: 0,    z: 5800,  kind: "strip" },
  { name: "Gale Saddle",     x: 620,  z: 3200,  kind: "saddle" },
  { name: "Pinewood Village", x: -640, z: 1500, kind: "village" },
];

export function groundHeight(x, z) {
  const wall = Math.pow(clamp((Math.abs(x) - 420) / 900, 0, 1.6), 1.7) * 640;
  const rolls = Math.sin(z * 0.0011 + x * 0.0006) * 26 + Math.cos(z * 0.0027) * 12;
  const lakeDip = -18 * Math.exp(-(((x + 520) / 380) ** 2 + ((z - 4700) / 620) ** 2));
  const stripFlat = Math.exp(-((x / 90) ** 2)) *
    (Math.exp(-((z / 420) ** 2)) + Math.exp(-(((z - 5800) / 420) ** 2)));
  return Math.max(0, (wall + rolls + lakeDip) * (1 - clamp(stripFlat, 0, 1)));
}

// Sky palette by hour: stops the renderer lerps between. Weather then
// greys or darkens whatever the hour chose.
const SKY_STOPS = [
  { h: 0,    top: "#0a1026", mid: "#16224a", low: "#2c3a66", sun: "#dfe8ff", light: 0.32 },
  { h: 5.5,  top: "#4a5f96", mid: "#a87a8e", low: "#f2a878", sun: "#ffb37a", light: 0.68 },
  { h: 8,    top: "#5f97c9", mid: "#9fc3e2", low: "#f2ddba", sun: "#fff3d6", light: 0.95 },
  { h: 13,   top: "#4f8fd0", mid: "#a8cdec", low: "#e8f0e4", sun: "#ffffff", light: 1.0 },
  { h: 17.5, top: "#5a7fb8", mid: "#c99a7a", low: "#f4b183", sun: "#ffcf9e", light: 0.85 },
  { h: 19.5, top: "#26305e", mid: "#8a5570", low: "#e07a52", sun: "#ff9a5c", light: 0.5 },
  { h: 21.5, top: "#0a1026", mid: "#16224a", low: "#2c3a66", sun: "#dfe8ff", light: 0.32 },
  { h: 24,   top: "#0a1026", mid: "#16224a", low: "#2c3a66", sun: "#dfe8ff", light: 0.32 },
];

function rgbOf(colour) {
  if (colour.startsWith("#")) return [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  return colour.match(/\d+/g).slice(0, 3).map(Number); // already an rgb() string
}
function hexLerp(a, b, t) {
  const pa = rgbOf(a), pb = rgbOf(b);
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(",")})`;
}

export function skyAt(hour, weather) {
  let i = 0;
  while (i < SKY_STOPS.length - 2 && SKY_STOPS[i + 1].h < hour) i++;
  const a = SKY_STOPS[i], b = SKY_STOPS[i + 1];
  const t = clamp((hour - a.h) / Math.max(0.001, b.h - a.h), 0, 1);
  const sky = {
    top: hexLerp(a.top, b.top, t), mid: hexLerp(a.mid, b.mid, t),
    low: hexLerp(a.low, b.low, t), sun: hexLerp(a.sun, b.sun, t),
    light: lerp(a.light, b.light, t),
    night: clamp(1 - Math.abs(hour - 12) / 7.5, 0, 1) < 0.25 || hour < 5.6 || hour > 20.4,
  };
  if (weather === "storm" || weather === "front") {
    sky.top = hexLerp("#3c4658", sky.top, 0.35);
    sky.mid = hexLerp("#5c6675", sky.mid, 0.4);
    sky.low = hexLerp("#8b8d84", sky.low, 0.45);
    sky.light *= 0.72;
  }
  if (weather === "snow") { sky.low = hexLerp("#e8eef2", sky.low, 0.4); sky.light *= 0.92; }
  return sky;
}

// Where the sun/moon sits for the hour, as screen-space fractions.
export function sunSpot(hour) {
  const day = clamp((hour - 5.5) / 14, 0, 1);
  return { x: 0.12 + day * 0.76, y: 0.62 - Math.sin(day * Math.PI) * 0.44, moon: hour < 5.5 || hour > 19.8 };
}
