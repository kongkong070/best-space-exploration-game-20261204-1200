// Lumen Drift hand-in: copy the static game and its screenshots into the
// output directory, then let the kit's dossier builder describe them.
// Runs under Node 22 with no install and no network; MAKEFUN_OUTPUT_DIR
// stands in for /output outside the grader.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The grader mounts /output as a bind mount, so the directory itself must
// never be removed: clear only what is inside it.
function clearChildren(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

// Refuse to hand in a broken chart: the entry page and 3-4 screenshots must
// be present before anything is copied, so a bad run fails loudly here
// instead of quietly at the gate.
function validate(): void {
  const index = join(here, "game", "index.html");
  if (!existsSync(index)) throw new Error("game/index.html is missing");
  const shots = readdirSync(join(here, "screenshots")).filter((f) => /\.(png|jpe?g)$/i.test(f));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  }
}

validate();
clearChildren(outputDir);
copyTree("game");
copyTree("screenshots");

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`lumen-drift: game + screenshots handed in, dossier ${dossier.length} bytes`);
