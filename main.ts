// Hollowfall's hand-in program (Node 22+, standard library only).
//
// The game is this repository's game/ folder: plain static files that a desktop browser loads
// offline (index.html and its ES modules, no library, no network request). Running this program copies
// game/ and screenshots/ beside it into the output folder and writes dossier.json there with the
// vendored make.fun library, so the dossier the judge reads is built from the same bytes the gate
// checks. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the game locally with `node serve.ts` and open http://localhost:8080 to play it.

import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: text_max_bytes shapes how much source the dossier carries, and the rest
// refuse here what the gate would refuse there (screenshots over 4 or 256 KiB each; game/ over 993
// entries or 48 MiB; a path under game/ over 1000 bytes).
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Total files and bytes under `dir`, accumulated into `total` as the tree is walked. */
function measure(dir: string, total = { files: 0, bytes: 0 }) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) measure(path, total);
    else {
      total.files += 1;
      total.bytes += statSync(path).size;
    }
  }
  return total;
}

/** Copy a folder's contents into a folder that already exists (or is made here). */
function mirror(from: string, to: string) {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(output, { recursive: true });
mirror(join(repo, 'game'), join(output, 'game'));
mirror(join(repo, 'screenshots'), join(output, 'screenshots'));

const dossier = buildDossier(output, CAPS);
writeFileSync(join(output, 'dossier.json'), dossier);

const game = measure(join(output, 'game'));
const shots = readdirSync(join(output, 'screenshots')).length;
console.log(`Hollowfall handed in at ${output}`);
console.log(`game/: ${game.files} files, ${game.bytes} bytes`);
console.log(`screenshots/: ${shots}`);
console.log(`dossier.json: ${dossier.length} bytes`);
