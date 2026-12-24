// Embervale hand-in program: copies the playable game and its screenshots
// into the output directory and writes the dossier the scorer rebuilds.
// Node 22 standard library only; deterministic across both runs.
import { buildDossier } from './vendor/makefun-game.ts';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function ensureDirectory(path: string): void {
  mkdirSync(path, { recursive: true });
  chmodSync(path, 0o755);
}

function copyTreeSorted(sourceDir: string, targetDir: string): number {
  ensureDirectory(targetDir);
  let copied = 0;
  const entries = readdirSync(sourceDir, { withFileTypes: true })
    .slice()
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyTreeSorted(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
      copied += 1;
    } else {
      throw new Error(`refusing to copy non-regular entry: ${from}`);
    }
  }
  return copied;
}

function requireDirectory(path: string, label: string): void {
  let info;
  try {
    info = statSync(path);
  } catch {
    throw new Error(`${label} is missing at ${path}`);
  }
  if (!info.isDirectory()) throw new Error(`${label} is not a directory: ${path}`);
}

function main(): void {
  const gameSource = join(repoRoot, 'game');
  const shotsSource = join(repoRoot, 'screenshots');
  requireDirectory(gameSource, 'game/');
  requireDirectory(shotsSource, 'screenshots/');
  ensureDirectory(outputDir);
  const gameFiles = copyTreeSorted(gameSource, join(outputDir, 'game'));
  const shotFiles = copyTreeSorted(shotsSource, join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  console.log(
    `embervale: copied ${gameFiles} game files and ${shotFiles} screenshots, ` +
      `wrote dossier.json (${dossier.length} bytes) to ${outputDir}`,
  );
}

main();
