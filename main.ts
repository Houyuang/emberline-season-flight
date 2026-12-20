// main.ts — Emberline Season Flight hand-in. Copies the playable game
// and its screenshots into the output directory, then asks the kit's
// buildDossier for the dossier bytes and writes them as dossier.json.
// Runs directly under Node's type stripping; no build step, no deps.
// @ts-ignore: the vendored kit ships as erasable TypeScript.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(outDir, { recursive: true });
for (const part of ["game", "screenshots"]) {
  cpSync(join(here, part), join(outDir, part), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log(`Emberline Season Flight: dossier.json written (${dossier.length} bytes)`);
