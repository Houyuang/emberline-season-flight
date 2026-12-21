// Career economy: coins, upgrades, part damage, medals, difficulty.
import { UPGRADES, UPGRADE_COST, MEDALS } from "./missions.js";

export const PARTS = ["Engine", "Wing", "Tail", "Gear", "Tank", "Avionics"];
export const DIFFICULTIES = [
  { name: "Cadet", wind: 0.6, pay: 0.8, damage: 0.6 },
  { name: "Pilot", wind: 1.0, pay: 1.0, damage: 1.0 },
  { name: "Ace", wind: 1.45, pay: 1.35, damage: 1.4 },
];

export function newCareer() {
  return {
    coins: 650, sortie: 0, done: 0, aircraft: 0, difficulty: 1,
    upgrades: [ [0,0,0,0], [0,0,0,0], [0,0,0,0] ], // per aircraft, 4 each = 12
    damage: Object.fromEntries(PARTS.map(p => [p, 0])),
    medals: new Set(), score: 0, bestCombo: 0, livery: 0, eventsDone: 0,
  };
}

export function repairCost(career) {
  return Math.round(PARTS.reduce((a, p) => a + career.damage[p], 0) * 2.2);
}
export function repairAll(career) {
  const cost = repairCost(career);
  if (cost === 0 || career.coins < cost) return false;
  career.coins -= cost;
  for (const p of PARTS) career.damage[p] = 0;
  return true;
}
export function buyUpgrade(career, slot) {
  const lvl = career.upgrades[career.aircraft][slot];
  if (lvl >= 3) return false;
  const cost = UPGRADE_COST[slot] * (lvl + 1);
  if (career.coins < cost) return false;
  career.coins -= cost;
  career.upgrades[career.aircraft][slot]++;
  return true;
}
export function hurt(career, part, amount, diff) {
  career.damage[part] = Math.min(100, career.damage[part] + amount * diff.damage);
}
export function award(career, idx) {
  if (idx >= 0 && idx < MEDALS.length) career.medals.add(idx);
}
export { UPGRADES, UPGRADE_COST, MEDALS };
