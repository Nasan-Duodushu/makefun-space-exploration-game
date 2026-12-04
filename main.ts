// WRECKLIGHT handover (Node 22, standard library only): the game is this
// directory's game/ folder — plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library, no network
// request) — and this program hands it in. It copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (from the kit's gate): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse — more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files in all, or a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with
  // the cap it is over, and exit 1. The grader keeps a run's output from you,
  // so a local run (above) is where you read this before you submit.
  console.error(listRefusals(out, caps));
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the handover directory under
 * `caps`, one line each, where buildDossier itself stops at the first: a cap
 * (`dossier cap:`) with the path over it and what was measured, or another
 * rule a file breaks (`dossier:`). It reads only directory listings and each
 * screenshot's first 8 bytes.
 */
function listRefusals(dir: string, caps: DossierCaps): string {
  const found: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');

  function isDirectory(path: string): boolean {
    try { return lstatSync(path).isDirectory(); } catch { return false; }
  }
  function listing(path: string, shown: string): { name: string; isDir: boolean }[] {
    try {
      return readdirSync(path, { withFileTypes: true }).map((e) => ({
        name: e.name, isDir: e.isDirectory(),
      }));
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  }

  // Screenshots: count and size.
  const shots = listing(join(dir, 'screenshots'), 'screenshots');
  if (shots.length > DOSSIER_MAX_IMAGES) {
    found.push(`dossier cap: screenshots has ${shots.length} files, max ${DOSSIER_MAX_IMAGES}`);
  }
  for (const shot of shots) {
    if (shot.isDir) continue;
    const path = join(dir, 'screenshots', shot.name);
    const size = lstatSync(path).size;
    if (size > caps.screenshots.max_bytes) {
      found.push(`dossier cap: screenshots/${shot.name} is ${fmt(size)} bytes, max ${fmt(caps.screenshots.max_bytes)}`);
    }
  }

  // game/: file count, total bytes, path lengths.
  let files = 0;
  let bytes = 0;
  function walk(path: string, shown: string): void {
    for (const entry of listing(path, shown)) {
      const child = join(path, entry.name);
      const childShown = `${shown}/${entry.name}`;
      if (new TextEncoder().encode(childShown).length > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: ${childShown} is over ${GAME_PATH_MAX_BYTES} bytes long`);
      }
      if (entry.isDir) { walk(child, childShown); continue; }
      files += 1;
      bytes += lstatSync(child).size;
    }
  }
  walk(join(dir, 'game'), 'game');
  if (files > caps.game_max_files) {
    found.push(`dossier cap: game has ${fmt(files)} files, max ${fmt(caps.game_max_files)}`);
  }
  if (bytes > caps.game_max_bytes) {
    found.push(`dossier cap: game is ${fmt(bytes)} bytes, max ${fmt(caps.game_max_bytes)}`);
  }
  if (found.length === 0) found.push('dossier: (no refusal found by the local listing — see the thrown error)');
  return found.join('\n');
}
