// Neon Tang Grand Prix 霓虹唐城大獎賽 — make.fun hand-in program.
// Node 22, standard library only, no build step and no network: the
// entry is the static game/ folder (pseudo-3D kart racer, offline in
// desktop Chrome) plus screenshots/ (cover first: starting grid,
// arch finish, item row and lap counter in one frame).
//
// This program copies game/ and screenshots/ from beside this file
// into /output and writes /output/dossier.json with buildDossier
// from the vendored kit library (vendor/makefun-game.ts, unchanged),
// so the dossier matches the gate's rebuild byte for byte.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text 160 KiB, at most 4 screenshots of
// 256 KiB each, game/ at most 993 entries and 48 MiB in all, paths
// at most 1000 bytes. Staying inside them is checked locally here
// because the grader keeps a run's output from the entrant.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Neon Tang Grand Prix: dossier.json (${dossier.length} bytes) written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Check screenshots/ (3-4 JPEG/PNG, each <=256KiB) and game/ size, then re-run.');
  process.exitCode = 1;
}
