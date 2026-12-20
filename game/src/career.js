// career.js — the season around the flying: coins, hangar ownership,
// upgrades, medals, the rival leaderboard, daily-challenge seeding and
// a guarded localStorage save (the game must also run where storage
// is blocked, so every touch is wrapped).

import { AIRCRAFT, DIFFICULTIES, MEDALS, RIVALS, SORTIES, daySeed, seeded } from "./data.js";

const SAVE_KEY = "emberline-season-flight-v1";

export function newCareer() {
  return {
    coins: 650, sortie: 0, done: [], scores: [], planeId: "sparrow",
    owned: ["sparrow"], upgrades: { sparrow: [], kestrel: [], ember: [] },
    livery: 0, difficulty: 1, medals: [], bestCombo: 0, photos: 0,
    dailies: 0, eventsWon: 0, cleanLandings: 0, replaysWatched: 0,
    parts: null, // carried damage between sorties until repaired
  };
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...newCareer(), ...JSON.parse(raw) };
  } catch { /* storage unavailable: fly a fresh season */ }
  return newCareer();
}
export function saveCareer(c) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(c)); } catch { /* ignore */ }
}

export const planeOf = (c) => AIRCRAFT.find((a) => a.id === c.planeId) || AIRCRAFT[0];
export const difficultyOf = (c) => DIFFICULTIES[c.difficulty];

export function buyPlane(c, id) {
  const plane = AIRCRAFT.find((a) => a.id === id);
  if (!plane || c.owned.includes(id) || c.coins < plane.price) return false;
  c.coins -= plane.price; c.owned.push(id); c.planeId = id;
  award(c, "Fleet Owner");
  return true;
}

export function buyUpgrade(c, planeId, index) {
  const plane = AIRCRAFT.find((a) => a.id === planeId);
  const up = plane?.upgrades[index];
  if (!up || c.upgrades[planeId].includes(index) || c.coins < up.cost) return false;
  c.coins -= up.cost; c.upgrades[planeId].push(index);
  if (c.upgrades[planeId].length === 4) award(c, "Fully Kitted");
  return true;
}

export function award(c, name) {
  if (MEDALS.some((m) => m.name === name) && !c.medals.includes(name)) {
    c.medals.push(name);
    return name;
  }
  return null;
}

// Rivals earn a deterministic slice of each sortie's pay, so the board
// is stable within a season and only your flying moves you up it.
export function leaderboard(c) {
  const rows = RIVALS.map((r, i) => {
    const rng = seeded(9000 + i * 131);
    let total = 0;
    for (let s = 0; s < SORTIES.length; s++) {
      if (s < c.done.length || c.done.includes(s)) total += SORTIES[s].pay * r.pace * (0.82 + rng() * 0.36);
      else rng();
    }
    return { name: r.name, total: Math.round(total), you: false };
  });
  rows.push({ name: "You — Emberline", total: c.scores.reduce((a, b) => a + b, 0), you: true });
  return rows.sort((a, b) => b.total - a.total);
}

export function seasonVerdict(c) {
  const board = leaderboard(c);
  const rank = board.findIndex((r) => r.you) + 1;
  const titles = ["Season Champion", "Podium Finish", "Podium Finish", "Midfield Regular",
                  "Midfield Regular", "Valley Enthusiast", "Wooden Propeller"];
  return { rank, title: titles[rank - 1], board,
           coins: c.coins, medals: c.medals.length,
           sorties: c.done.length };
}

// Today's challenge: same wind, weather and event for every pilot.
export function dailyChallenge(date = new Date()) {
  const rng = seeded(daySeed(date));
  const sortie = Math.floor(rng() * SORTIES.length);
  return {
    seed: daySeed(date), sortie,
    windBoost: Math.round((rng() * 2.4 - 0.6) * 10) / 10,
    eventAt: 0.3 + rng() * 0.45,
    label: `Daily ${date.toISOString().slice(0, 10)} · ${SORTIES[sortie].name}`,
  };
}
