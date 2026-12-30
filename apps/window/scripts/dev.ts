// Opens the window from this checkout, on the checkout's service. Quit it from its tray icon, or stop everything with
// `bun run dev:stop`. MIOLO_DATA_DIR chooses another data folder; the browser's logins then live apart too.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { windowBuild } from './window-build';

const WINDOW = resolve(import.meta.dir, '..');

const ELECTRON = join(WINDOW, 'node_modules', 'electron');

// Electron's program is downloaded by its own script, which Bun does not run at install.
if (!existsSync(join(ELECTRON, 'path.txt'))) {
  console.log('Downloading Electron…');
  await Bun.spawn([process.execPath, join(ELECTRON, 'install.js')], { stdout: 'inherit', stderr: 'inherit' }).exited;
}

const program = join(ELECTRON, 'dist', z.string().parse(await Bun.file(join(ELECTRON, 'path.txt')).text()).trim());

const window = Bun.spawn([program, await windowBuild(), ...process.argv.slice(2)], {
  env: { ...process.env, MIOLO_SERVICE_BUN: process.execPath, MIOLO_SERVICE_ENTRY: join(WINDOW, '..', 'service', 'src', 'main.ts') },
  stdio: ['ignore', 'inherit', 'inherit'],
});

process.exit(await window.exited);
