// Embervale delivery step.
//
// Mirrors the playable build (game/) and its screenshots (screenshots/)
// into the grader's output folder, then asks the vendored helper to
// summarise that folder into dossier.json.
//
// The output folder itself is provided by the grader and may be owned
// by a different user than this process, so we only ever create entries
// inside it: its own permissions are left exactly as found, and every
// permission tweak below is best-effort rather than fatal.
import { buildDossier } from './vendor/makefun-game.ts';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Permission changes can fail with EPERM/EACCES when an entry already
// exists under another owner; that must never sink the whole run.
function adjustMode(path: string, mode: number): void {
  try {
    chmodSync(path, mode);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'EPERM' && code !== 'EACCES') throw err;
  }
}

// Create a folder we own the contents of (a subdirectory of the output),
// aiming for 0755. Never used on the output root itself.
function prepareFolder(path: string): void {
  mkdirSync(path, { recursive: true, mode: 0o755 });
  adjustMode(path, 0o755);
}

// Drop a stale destination file before replacing it, so a re-run into a
// folder that already holds files from an earlier pass (possibly under
// a different owner, but inside a writable directory) still succeeds.
function clearStaleFile(path: string): void {
  if (!existsSync(path)) return;
  try {
    unlinkSync(path);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'EPERM' && code !== 'EACCES' && code !== 'ENOENT') throw err;
  }
}

function mirrorTree(sourceDir: string, targetDir: string): number {
  prepareFolder(targetDir);
  const names = readdirSync(sourceDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  let count = 0;
  for (const entry of names) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      count += mirrorTree(from, to);
    } else if (entry.isFile()) {
      clearStaleFile(to);
      copyFileSync(from, to);
      adjustMode(to, 0o644);
      count += 1;
    } else {
      throw new Error(`unsupported entry in source tree: ${from}`);
    }
  }
  return count;
}

function assertSourceFolder(path: string, label: string): void {
  let info;
  try {
    info = statSync(path);
  } catch {
    throw new Error(`expected ${label} folder at ${path}, found nothing`);
  }
  if (!info.isDirectory()) {
    throw new Error(`expected ${label} to be a folder: ${path}`);
  }
}

function deliver(): void {
  const gameSource = join(here, 'game');
  const shotsSource = join(here, 'screenshots');
  assertSourceFolder(gameSource, 'game/');
  assertSourceFolder(shotsSource, 'screenshots/');

  // The output root may pre-exist under another owner (grader mount);
  // creating it when absent is fine, touching its mode is not.
  mkdirSync(destination, { recursive: true, mode: 0o755 });

  const gameCount = mirrorTree(gameSource, join(destination, 'game'));
  const shotCount = mirrorTree(shotsSource, join(destination, 'screenshots'));

  const dossier = buildDossier(destination, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  const dossierPath = join(destination, 'dossier.json');
  clearStaleFile(dossierPath);
  writeFileSync(dossierPath, dossier);
  adjustMode(dossierPath, 0o644);

  console.log(
    `embervale: ${gameCount} game files, ${shotCount} screenshots, ` +
      `dossier.json ${dossier.length} bytes -> ${destination}`,
  );
}

deliver();
