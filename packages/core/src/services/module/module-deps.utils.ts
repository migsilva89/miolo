import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { modulePackageJson } from '../../types/module.types';
import { MODULE_DEPS_INSTALL_MS, MODULE_HOSTS_SERVICE, MODULE_HOSTS_VIEW } from './module.constants';

const MODULE_DEPS_NAME = /^(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/u;

const MODULE_DEPS_SPEC = /^[\w.^~<>=|* -]+$/u;

export function moduleDepsWanted(dir: string): Record<string, string> {
  const file = join(dir, 'package.json');

  if (!existsSync(file) || existsSync(join(dir, 'node_modules'))) {
    return {};
  }

  const { dependencies = {} } = modulePackageJson.parse(JSON.parse(readFileSync(file, 'utf8')));
  const hosts = new Set([...MODULE_HOSTS_VIEW, ...MODULE_HOSTS_SERVICE]);

  return Object.fromEntries(Object.entries(dependencies).filter(([name, spec]) => !hosts.has(name) && !spec.startsWith('workspace:')));
}

function moduleDepsManifest(wanted: Record<string, string>): string {
  return `${JSON.stringify({ private: true, dependencies: wanted }, null, 2)}\n`;
}

export function moduleDepsMissing(dir: string, depsDir: string): string[] {
  const wanted = moduleDepsWanted(dir);
  const names = Object.keys(wanted);
  const manifest = join(depsDir, 'package.json');

  if (names.length === 0) {
    return [];
  }

  if (!existsSync(manifest) || readFileSync(manifest, 'utf8') !== moduleDepsManifest(wanted)) {
    return names;
  }

  return names.filter((name) => !existsSync(join(depsDir, 'node_modules', name, 'package.json')));
}

export function moduleDepsStamp(depsDir: string): string {
  const lock = join(depsDir, 'bun.lock');

  return existsSync(lock) ? readFileSync(lock, 'utf8') : '';
}

function moduleDepsNative(folder: string, found: string[] = []): string[] {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);

    if (entry.isDirectory()) {
      moduleDepsNative(path, found);
    } else if (entry.name.endsWith('.node') || entry.name === 'binding.gyp') {
      found.push(path);
    } else if (entry.name === 'package.json') {
      const { os, cpu, gypfile } = modulePackageJson.parse(JSON.parse(readFileSync(path, 'utf8')));

      if (os || cpu || gypfile === true) {
        found.push(path);
      }
    }
  }

  return found;
}

function moduleDepsPackageOf(path: string, modules: string): string {
  const parts = path.slice(modules.length + 1).split(/[\\/]/u);
  const at = parts.lastIndexOf('node_modules');
  const rest = at === -1 ? parts : parts.slice(at + 1);

  return rest[0]?.startsWith('@') ? `${rest[0]}/${rest[1] ?? ''}` : (rest[0] ?? '');
}

export async function moduleDepsInstall(dir: string, depsDir: string): Promise<string[]> {
  const wanted = moduleDepsWanted(dir);
  const refused = Object.entries(wanted).find(([name, spec]) => !MODULE_DEPS_NAME.test(name) || !MODULE_DEPS_SPEC.test(spec));

  if (refused) {
    throw new Errors.CONFLICT({ internal: `"${refused[0]}": "${refused[1]}" is not a library from npm with a version; only names and versions like "^1.2.0" are installed` });
  }

  if (Object.keys(wanted).length === 0) {
    return [];
  }

  rmSync(depsDir, { recursive: true, force: true });
  mkdirSync(depsDir, { recursive: true });
  writeFileSync(join(depsDir, 'package.json'), moduleDepsManifest(wanted));

  const install = Bun.spawn([process.execPath, 'install', '--production', '--ignore-scripts', '--no-progress'], {
    cwd: depsDir,
    stdout: 'ignore',
    stderr: 'pipe',
    windowsHide: true,
    timeout: MODULE_DEPS_INSTALL_MS,
  });

  if (await install.exited !== 0) {
    const reason = (await new Response(install.stderr).text()).trim().split(/\r?\n/u).slice(-5).join(' ');

    rmSync(depsDir, { recursive: true, force: true });
    throw new Errors.CONFLICT({ internal: `bun install failed: ${reason || `it stopped after ${MODULE_DEPS_INSTALL_MS / 1000} seconds`}` });
  }

  const modules = join(depsDir, 'node_modules');
  const native = [...new Set(moduleDepsNative(modules).map((path) => moduleDepsPackageOf(path, modules)))];

  if (native.length > 0) {
    rmSync(depsDir, { recursive: true, force: true });
    throw new Errors.CONFLICT({ internal: `${native.join(', ')} ${native.length === 1 ? 'has' : 'have'} parts built for one system, so ${native.length === 1 ? 'it' : 'they'} would not work the same on macOS and Windows; use a library written only in JavaScript` });
  }

  return Object.entries(wanted).map(([name, spec]) => `${name}@${spec}`);
}
