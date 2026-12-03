// Aurora Coast GP — hand-in program (Node 22, standard library only).
//
// The playable game lives in game/ as plain static files: index.html plus ES
// modules, no library, no network request, so a desktop browser can open it
// offline. This program copies game/ and screenshots/ next to itself into
// the output directory and writes dossier.json there with the vendored
// make.fun library — the summary the judge reads.
//
// Locally:  node serve.ts            (play at http://localhost:8080)
//           MAKEFUN_OUTPUT_DIR=out node main.ts   (write out/dossier.json)
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps the scorer applies: at most four screenshots of 256 KiB each, a game
// tree under 48 MiB and 993 entries, paths under game/ below 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) return;
  cpSync(from, join(outDir, name), { recursive: true });
}

// A plain-language preflight so a local run names every problem at once
// instead of stopping at the first refusal buildDossier would raise.
function preflight(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing — the page a browser opens');
  }
  let gameBytes = 0;
  let gameFiles = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        gameFiles++;
        gameBytes += statSync(path).size;
      } else {
        problems.push(`game/ holds a non-plain file: ${path}`);
      }
    }
  };
  if (existsSync(gameDir)) walk(gameDir);
  if (gameFiles > caps.game_max_files!) problems.push(`game/ has ${gameFiles} files (max ${caps.game_max_files})`);
  if (gameBytes > caps.game_max_bytes!) problems.push(`game/ is ${gameBytes} bytes (max ${caps.game_max_bytes})`);

  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length === 0) problems.push('screenshots/ holds no image — the first by name is the cover');
  if (shots.length > caps.screenshots!.max) {
    problems.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots!.max}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > caps.screenshots!.max_bytes) {
      problems.push(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots!.max_bytes})`);
    }
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
copyTree('screenshots');

const problems = preflight();
if (problems.length > 0) {
  console.error(`main.ts: no dossier.json written:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
