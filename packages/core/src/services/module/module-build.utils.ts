import { Errors } from '@miolo/errors';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, win32 } from 'node:path';
import { pathToFileURL } from 'node:url';
import { moduleServiceHosts } from '../../types/module.types';
import { moduleDepsMissing, moduleDepsStamp } from './module-deps.utils';
import { MODULE_BUILD_VERSION, MODULE_HOSTS_SERVICE, MODULE_HOSTS_VIEW, MODULE_SERVICE_PARTS } from './module.constants';
import type * as ModuleTypes from '../../types/module.types';
import type { BuildOutput, BunPlugin } from 'bun';

export function moduleBuildFileList(dir: string, root = dir, seen = new Set<string>()): string[] {
  seen.add(realpathSync(dir));

  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'node_modules')
    .map((entry) => join(dir, entry.name))
    .flatMap((path) => {
      if (statSync(path, { throwIfNoEntry: false })?.isDirectory() !== true) {
        return [relative(root, path)];
      }

      return seen.has(realpathSync(path)) ? [] : moduleBuildFileList(path, root, seen);
    })
    .sort();
}

function moduleBuildHash(dir: string, stamp: string, depsDir: string): string {
  const hash = createHash('sha256').update(MODULE_BUILD_VERSION).update(stamp).update(moduleDepsStamp(depsDir));

  for (const file of moduleBuildFileList(dir)) {
    hash.update(file.replaceAll('\\', '/')).update(readFileSync(join(dir, file)));
  }

  return hash.digest('hex').slice(0, 16);
}

function moduleBuildEntry(files: Partial<Record<string, string>>): string {
  return Object.entries(files)
    .map(([name, file]) => `export { default as ${name} } from ${JSON.stringify(String(file).replaceAll('\\', '/'))};`)
    .join('\n');
}

function moduleBuildResolver(hosts: string[], hostDir: string, depsDir: string): BunPlugin {
  return {
    name: 'miolo-module',
    setup(build) {
      build.onResolve({ filter: /^[^./]/u }, ({ path, importer }) => {
        if (win32.isAbsolute(path) || hosts.some((host) => path === host || path.startsWith(`${host}/`)) || isBuiltin(path)) {
          return undefined;
        }

        const fromDeps = relative(depsDir, importer);
        const isDep = !fromDeps.startsWith('..') && !isAbsolute(fromDeps);
        const hasDeps = existsSync(join(depsDir, 'node_modules'));

        for (const from of isDep || !hasDeps ? [dirname(importer)] : [depsDir, dirname(importer)]) {
          try {
            return { path: Bun.resolveSync(path, from) };
          } catch {
            continue;
          }
        }

        return { path: Bun.resolveSync(path, hostDir) };
      });
    },
  };
}

function moduleBuildFailure(built: BuildOutput): string {
  const log = built.logs.find((entry) => entry.level === 'error') ?? built.logs.at(0);
  const where = log?.position ? `${basename(log.position.file)}, line ${log.position.line}: ` : '';

  return `${where}${log ? log.message : 'the build failed'}`;
}

function moduleBuildBoundary(built: BuildOutput, dir: string): void {
  const real = realpathSync(dir);
  const moduleBuildIsServicePart = (path: string) => dirname(resolve(path)) === real && MODULE_SERVICE_PARTS.some((part) => part !== 'settings' && basename(path).replace(/\.(tsx?|js)$/u, '') === part);

  for (const input of Object.values(built.metafile?.inputs ?? {})) {
    const refused = input.imports.find((entry) => entry.path.startsWith('node:') || moduleBuildIsServicePart(entry.path));

    if (refused) {
      throw new Errors.INTERNAL_ERROR({ internal: `card, Board and mini Board cannot import ${refused.path.startsWith('node:') ? refused.path : basename(refused.path)}, which runs only in the service` });
    }
  }
}

async function moduleBuildBundle(params: ModuleTypes.ModuleBundleParams): Promise<boolean> {
  const { files, outDir, entryDir, name, isView, hostDir, depsDir } = params;

  if (Object.keys(files).length === 0) {
    return false;
  }

  const entry = join(entryDir, `${basename(dirname(outDir))}-${name}.ts`);

  mkdirSync(entryDir, { recursive: true });
  writeFileSync(entry, moduleBuildEntry(files));

  const built = await Bun.build({
    entrypoints: [entry],
    naming: `${name}.[ext]`,
    format: 'cjs',
    target: isView ? 'browser' : 'node',
    minify: isView,
    jsx: { development: false },
    external: isView ? MODULE_HOSTS_VIEW : MODULE_HOSTS_SERVICE,
    plugins: [moduleBuildResolver(isView ? MODULE_HOSTS_VIEW : MODULE_HOSTS_SERVICE, hostDir, depsDir)],
    metafile: isView,
    throw: false,
  });

  rmSync(entry, { force: true });

  if (!built.success) {
    throw new Errors.INTERNAL_ERROR({ internal: moduleBuildFailure(built) });
  }

  if (isView) {
    moduleBuildBoundary(built, params.dir);
  }

  await Promise.all(built.outputs.map(async (output) => {
    const text = await output.text();

    writeFileSync(
      join(outDir, `${name}${extname(output.path)}`),
      output.kind === 'entry-point' ? `export default function (require) {\nconst module = { exports: {} };\nconst exports = module.exports;\n${text}\nreturn module.exports;\n}\n` : text,
    );
  }));

  return true;
}

export async function moduleBuild(params: ModuleTypes.ModuleBuildParams): Promise<ModuleTypes.ModuleBuilt> {
  const { dir, id, buildDir, depsDir, shippedDir, hostDir, stamp, service, views } = params;
  const missing = moduleDepsMissing(dir, depsDir);

  if (missing.length > 0) {
    throw new Errors.INTERNAL_ERROR({ internal: `it needs libraries that are not installed: ${missing.join(', ')}. Run module_install, which asks the owner` });
  }

  const hash = moduleBuildHash(dir, stamp, depsDir);
  const outDir = join(buildDir, id, hash);
  const done = join(outDir, 'built.json');
  const shipped = shippedDir ? join(shippedDir, hash) : null;

  if (!existsSync(done) && shipped && existsSync(join(shipped, 'built.json'))) {
    rmSync(outDir, { recursive: true, force: true });
    cpSync(shipped, outDir, { recursive: true });
  }

  if (!existsSync(done)) {
    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });

    try {
      await moduleBuildBundle({
        dir,
        files: service,
        outDir,
        entryDir: join(buildDir, '.entries'),
        name: 'service',
        isView: false,
        hostDir,
        depsDir,
      });
      await moduleBuildBundle({
        dir,
        files: views,
        outDir,
        entryDir: join(buildDir, '.entries'),
        name: 'view',
        isView: true,
        hostDir,
        depsDir,
      });
    } catch (error) {
      rmSync(outDir, { recursive: true, force: true });
      throw error;
    }

    writeFileSync(done, JSON.stringify({ id, hash }));
  }

  for (const old of readdirSync(join(buildDir, id))) {
    if (old !== hash) {
      rmSync(join(buildDir, id, old), { recursive: true, force: true });
    }
  }

  return {
    hash,
    service: join(outDir, 'service.js'),
    view: existsSync(join(outDir, 'view.js')) ? {
      js: `/modules/${id}/${hash}/view.js`,
      css: existsSync(join(outDir, 'view.css')) ? `/modules/${id}/${hash}/view.css` : null,
    } : null,
  };
}

export async function moduleBuildEvaluate(file: string): Promise<ModuleTypes.ModuleServiceExports> {
  const imported: { default: ModuleTypes.ModuleFactory } = await import(pathToFileURL(file).href);
  const nodeRequire = createRequire(import.meta.url);

  return imported.default((name) => moduleServiceHosts.get(name) ?? nodeRequire(name));
}
