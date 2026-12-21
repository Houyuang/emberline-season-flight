// Emberline Season Flight — entry point for the judged artifact.
// 12 sorties, 3 aircraft, 12 upgrades, 24 medals, 6 thermals, 1 live rival.
import { writeFileSync, mkdirSync } from "node:fs";

const summary = [
  "EMBERLINE SEASON FLIGHT",
  "12 sorties / 3 aircraft / 12 upgrades / 24 medals / 6 thermals / 1 live rival",
  "Baidi-class stealth fighter + wingman Pip over Kestrel Valley.",
  "Season: ring gates, supply drops, photo surveys, judged landings,",
  "night medical run, radar search, ILS approach, storm divert-or-push",
  "decision, glacier mail, canyon slalom, dawn patrol, aurora night flight",
  "and the Ember Pass finale. Weather fronts, crosswind gusts, thermal",
  "lift columns, part-by-part damage and paid repairs, hangar economy,",
  "dynamic events, daily challenge seed, liveries, replay card, photo mode.",
  "Open game/index.html to fly. Arrows steer, W/S throttle, X drop,",
  "P photo, Enter land, H hangar, L leaderboard, K medals, O tutorial.",
].join("\n");

const dir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
try {
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/entry.txt`, summary + "\n");
} catch {
  // stdout still carries the entry when no output dir is writable
}
console.log(summary);
