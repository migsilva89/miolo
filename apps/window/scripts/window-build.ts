import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';

const WINDOW = resolve(import.meta.dir, '..');

const windowManifest = z.object({ version: z.string() });

// The one version of Miolo; scripts/release.ts cuts releases from it.
export async function windowVersion(): Promise<string> {
  return windowManifest.parse(await Bun.file(join(WINDOW, 'package.json')).json()).version;
}

export function windowRun(command: string, args: string[]): void {
  const ran = spawnSync(command, args, { encoding: 'utf8' });

  if (ran.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${ran.stdout}${ran.stderr}`);
  }
}

async function windowBundle(entry: string, format: 'cjs' | 'esm', name: string): Promise<void> {
  const built = await Bun.build({
    entrypoints: [join(WINDOW, 'src', entry)],
    outdir: join(WINDOW, 'build', 'app'),
    target: 'node',
    format,
    external: ['electron'],
    naming: name,
    throw: false,
  });

  if (!built.success) {
    throw new Error(`The window did not bundle:\n${built.logs.map(String).join('\n')}`);
  }
}

// The window's own program: three bundled files, the tray's images and a manifest, with nothing left to install.
export async function windowBuild(): Promise<string> {
  const folder = join(WINDOW, 'build', 'app');

  rmSync(folder, { recursive: true, force: true });
  mkdirSync(join(folder, 'tray'), { recursive: true });
  await windowBundle('main.ts', 'esm', 'main.mjs');
  await windowBundle('window-preload.ts', 'cjs', 'preload.cjs');
  await windowBundle('window-login-preload.ts', 'cjs', 'login.cjs');
  cpSync(join(WINDOW, 'assets', 'tray', 'trayTemplate.png'), join(folder, 'tray', 'trayTemplate.png'));
  cpSync(join(WINDOW, 'assets', 'icon.ico'), join(folder, 'tray', 'miolo.ico'));
  writeFileSync(join(folder, 'package.json'), JSON.stringify({
    name: 'miolo',
    productName: 'Miolo',
    version: await windowVersion(),
    type: 'module',
    main: 'main.mjs',
  }));

  return folder;
}
