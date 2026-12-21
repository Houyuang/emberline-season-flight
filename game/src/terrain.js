// Deterministic valley: height field, named landmarks, scattered detail.
// Same seed every load so the daily challenge and screenshots agree.
function hash(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function groundHeight(x, z) {
  const side = Math.pow(Math.abs(x) / 900, 2.2) * 420;
  const roll = Math.sin(z * 0.0016 + x * 0.0007) * 46 + Math.cos(z * 0.0009) * 30;
  const ridge = Math.max(0, Math.sin(z * 0.00045 + 1.7)) * 90;
  return side + roll + ridge - 40;
}

export const LANDMARKS = [
  { name: "Pinewatch Tower", x: -420, z: 2100, kind: "tower" },
  { name: "Lake Sorrow", x: 520, z: 3200, kind: "lake" },
  { name: "Heron Marsh", x: -560, z: 4600, kind: "marsh" },
  { name: "Northlight Field", x: 0, z: 8600, kind: "airfield" },
  { name: "Gale Saddle", x: 380, z: 6400, kind: "pass" },
  { name: "Ember Village", x: -300, z: 5400, kind: "village" },
];

export function scatter(z0, z1, cell) {
  const out = [];
  for (let z = Math.floor(z0 / cell) * cell; z < z1; z += cell) {
    for (let x = -1100; x <= 1100; x += cell) {
      const r = hash(x, z);
      if (r < 0.42) continue;
      const jx = x + (hash(z, x) - 0.5) * cell * 0.8;
      const jz = z + (r - 0.5) * cell * 0.8;
      if (Math.abs(jx) < 130 && jz > 8000) continue; // keep runway clear
      out.push({ x: jx, z: jz, s: 0.7 + r * 0.9, kind: r > 0.93 ? "rock" : r > 0.86 ? "bush" : "pine" });
    }
  }
  return out;
}
