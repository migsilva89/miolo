// The part of a release both systems share: the service bundled into one file, with the page, the official modules
// and their builds, the bots' core skills and the packages it loads from disk at run time beside it, staged in the
// window's build folder for electrobun.config.ts to copy into the app.
// It runs on the system the release is for, so the native packages it copies are that system's.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { z } from 'zod';
import { serviceWebWrite } from '@miolo/service/src/service-web';

export const ROOT = join(import.meta.dir, '..');

export const WINDOW = join(ROOT, 'apps', 'window');

// Inside the window's build folder, which every check ignores; electrobun.config.ts copies it into the app.
export const STAGE_NAME = join('build', 'release-service');

export const STAGE = join(WINDOW, STAGE_NAME);

const STAGE_MODULES = join(STAGE, 'node_modules');

const SERVICE_ENTRY = join(ROOT, 'apps', 'service', 'src', 'main.ts');

const START_TIMEOUT_MS = 60_000;

// A package whose code reaches its own files (a .wasm, a worker, its package.json) through these, or imports a file
// of its own the bundler cannot follow, cannot be inlined: once bundled, the path points at this checkout or nowhere.
// Such packages are copied whole instead.
const OWN_FILE_MARKS = ['import.meta.url', 'import.meta.dir', '__dirname', '__filename'];

const SKIPPED_FILES = /\.(map|d\.ts|d\.mts|d\.cts)$/u;

const releasePackageJson = z.object({
  name: z.string(),
  version: z.string().default('0.0.0'),
  dependencies: z.record(z.string(), z.string()).default({}),
  optionalDependencies: z.record(z.string(), z.string()).default({}),
  peerDependencies: z.record(z.string(), z.string()).default({}),
  peerDependenciesMeta: z.record(z.string(), z.object({ optional: z.boolean().optional() })).default({}),
});

const releaseMetafile = z.object({
  inputs: z.record(z.string(), z.object({ imports: z.array(z.object({ path: z.string(), external: z.boolean().optional() })) })),
});

const releaseLock = z.object({ port: z.number() });

const releaseConnectorIdsFile = z.record(z.string(), z.string());

export function releaseStep(text: string): void {
  console.log(`\n▸ ${text}`);
}

export function releaseFail(text: string): never {
  throw new Error(text);
}

function releasePackageOf(path: string): { name: string; dir: string } | null {
  const at = path.lastIndexOf(`node_modules${sep}`);

  if (at === -1) {
    return null;
  }

  const [first = '', second = ''] = path.slice(at + `node_modules${sep}`.length).split(sep);
  const name = first.startsWith('@') ? `${first}/${second}` : first;

  return { name, dir: realpathSync(join(path.slice(0, at), 'node_modules', ...name.split('/'))) };
}

function releaseFind(name: string, from: string): string | null {
  const candidate = basename(from) === 'node_modules' ? null : join(from, 'node_modules', ...name.split('/'));

  if (candidate && existsSync(join(candidate, 'package.json'))) {
    return realpathSync(candidate);
  }

  return dirname(from) === from ? null : releaseFind(name, dirname(from));
}

export function releaseManifest(dir: string) {
  return releasePackageJson.parse(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')));
}

function releaseHasAddon(dir: string): boolean {
  if ([...new Bun.Glob('**/*.node').scanSync({ cwd: dir, onlyFiles: true })].length > 0) {
    return true;
  }

  return Object.keys(releaseManifest(dir).optionalDependencies).some((name) => {
    const found = releaseFind(name, dir);

    return found !== null && [...new Bun.Glob('**/*.node').scanSync({ cwd: found, onlyFiles: true })].length > 0;
  });
}

function releaseResolves(path: string): boolean {
  try {
    Bun.resolveSync(path, STAGE);

    return true;
  } catch {
    return false;
  }
}

// A package may try an optional one and go on without it (linkedom tries canvas); that is not a missing package.
function releaseIsOptional(input: string, path: string): boolean {
  const owner = releasePackageOf(input);

  if (!owner) {
    return false;
  }

  const name = path.startsWith('@') ? path.split('/').slice(0, 2).join('/') : path.split('/')[0] ?? path;
  const manifest = releaseManifest(owner.dir);

  return name in manifest.optionalDependencies || manifest.peerDependenciesMeta[name]?.optional === true;
}

async function releaseBundle(external: string[], outdir: string | undefined) {
  return Bun.build({
    entrypoints: [SERVICE_ENTRY],
    target: 'bun',
    outdir,
    define: { 'process.env.MIOLO_SERVICE_BUILT': '"true"' },
    external: external.flatMap((name) => [name, `${name}/*`]),
    metafile: true,
    throw: false,
  });
}

// Packages with a native addon or that read their own files stay out of the bundle; found by reading what it took in.
async function releaseExternals(): Promise<Map<string, string>> {
  const externals = new Map<string, string>();

  const releaseScan = async (): Promise<Map<string, string>> => {
    const built = await releaseBundle([...externals.keys()], undefined);

    if (!built.success) {
      releaseFail(`The service did not bundle:\n${built.logs.map(String).join('\n')}`);
    }

    const found = new Map<string, string>();

    for (const [input, { imports }] of Object.entries(releaseMetafile.parse(built.metafile).inputs)) {
      const owner = releasePackageOf(resolve(input));

      if (!owner || externals.has(owner.name) || found.has(owner.name)) {
        continue;
      }

      const text = readFileSync(resolve(input), 'utf8');

      const loadsBesideItself = imports.some((entry) => entry.external && entry.path.startsWith('.'));

      if (loadsBesideItself || OWN_FILE_MARKS.some((mark) => text.includes(mark)) || releaseHasAddon(owner.dir)) {
        found.set(owner.name, owner.dir);
      }
    }

    return found;
  };

  const releaseUntilStill = async (): Promise<Map<string, string>> => {
    const found = await releaseScan();

    for (const [name, dir] of found) {
      externals.set(name, dir);
    }

    return found.size > 0 ? releaseUntilStill() : externals;
  };

  return releaseUntilStill();
}

// Copies a package and everything it depends on into node_modules, nesting a second version under the package that
// needs it, as npm would.
function releaseCopy(externals: Map<string, string>): void {
  const placed = new Map<string, string>();
  const queue = [...externals].map(([name, dir]) => ({ name, dir, parent: STAGE }));

  for (let next = queue.shift(); next; next = queue.shift()) {
    const { name, dir, parent } = next;
    const atRoot = join(STAGE_MODULES, ...name.split('/'));
    const target = !placed.has(atRoot) || placed.get(atRoot) === dir ? atRoot : join(parent, 'node_modules', ...name.split('/'));

    if (placed.get(target) === dir) {
      continue;
    }

    if (placed.has(target)) {
      releaseFail(`Two versions of ${name} need the same place in ${relative(STAGE, target)}`);
    }

    placed.set(target, dir);
    cpSync(dir, target, {
      recursive: true,
      dereference: true,
      filter: (source) => basename(source) !== 'node_modules' && !SKIPPED_FILES.test(source),
    });

    const manifest = releaseManifest(dir);

    for (const [dependency, isRequired] of [
      ...Object.keys(manifest.dependencies).map((key) => [key, true] as const),
      ...Object.keys(manifest.optionalDependencies).map((key) => [key, false] as const),
      ...Object.keys(manifest.peerDependencies).map((key) => [key, false] as const),
    ]) {
      const found = releaseFind(dependency, dir);

      if (found) {
        queue.push({
          name: dependency,
          dir: found,
          parent: target,
        });
      } else if (isRequired) {
        releaseFail(`${name} needs ${dependency}, which is not installed`);
      }
    }
  }
}

function releaseConnectorIds(): Record<string, string> {
  const file = join(ROOT, 'connector-ids.json');

  return existsSync(file) ? releaseConnectorIdsFile.parse(JSON.parse(readFileSync(file, 'utf8'))) : {};
}

function releaseOfficialModules(): string[] {
  return readdirSync(join(ROOT, 'modules')).filter((name) => existsSync(join(ROOT, 'modules', name, 'module.ts')));
}

export function releaseFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);

    return entry.isDirectory() ? releaseFiles(path) : [path];
  });
}

async function releaseWaitForLock(lockFile: string, deadline: number): Promise<number> {
  if (existsSync(lockFile)) {
    return releaseLock.parse(JSON.parse(readFileSync(lockFile, 'utf8'))).port;
  }

  if (Date.now() >= deadline) {
    return releaseFail('The bundled service did not start');
  }

  await Bun.sleep(250);

  return releaseWaitForLock(lockFile, deadline);
}

// Starts the bundled service once on an empty data folder: it must start, serve its page and build every official
// module. Those builds ship with the app, so a friend's first start copies them instead of building.
async function releaseSmoke(modules: string[]): Promise<void> {
  const dataDir = mkdtempSync(join(tmpdir(), 'miolo-release-'));
  const output: string[] = [];

  // From inside the stage, so the builds name their sources relative to it rather than by this checkout's path.
  const service = Bun.spawn([process.execPath, join(STAGE, 'main.js')], {
    cwd: STAGE,
    env: { ...process.env, MIOLO_DATA_DIR: dataDir },
    stdout: 'pipe',
    stderr: 'pipe',
  });

  void new Response(service.stdout).text().then((text) => output.push(text));
  void new Response(service.stderr).text().then((text) => output.push(text));

  try {
    const port = await releaseWaitForLock(join(dataDir, 'service.json'), Date.now() + START_TIMEOUT_MS);
    const page = await fetch(`http://127.0.0.1:${port}/`);

    if (!page.ok || !(await page.text()).includes('<script')) {
      releaseFail(`The bundled service's page answered ${page.status}`);
    }

    const builds = join(dataDir, 'module-builds');

    const done = readdirSync(builds)
      .filter((id) => !id.startsWith('.'))
      .flatMap((id) => readdirSync(join(builds, id)).map((hash) => join(builds, id, hash)))
      .filter((dir) => existsSync(join(dir, 'built.json')));

    if (done.length !== modules.length) {
      releaseFail(`The bundled service built ${done.length} of the ${modules.length} official modules`);
    }

    for (const dir of done) {
      cpSync(dir, join(STAGE, 'module-builds', basename(dir)), { recursive: true });
    }
  } finally {
    service.kill('SIGTERM');
    await service.exited;
    console.log(output.join('').trim());
    rmSync(dataDir, { recursive: true, force: true });
  }
}

export function releaseRun(command: string, args: string[]): string {
  const ran = spawnSync(command, args, { encoding: 'utf8' });

  if (ran.status !== 0) {
    releaseFail(`${command} ${args.join(' ')} failed:\n${ran.stdout}${ran.stderr}`);
  }

  return `${ran.stdout}${ran.stderr}`;
}

// Stages the service and checks it starts on its own; returns its size in bytes.
export async function releaseStage(): Promise<number> {
  releaseStep('Finding the packages the service loads from disk');

  const externals = await releaseExternals();

  console.log([...externals.keys()].sort().join(', '));

  rmSync(STAGE, { recursive: true, force: true });
  rmSync(join(WINDOW, 'artifacts'), { recursive: true, force: true });
  mkdirSync(STAGE, { recursive: true });

  releaseStep('Bundling the service');

  const bundled = await releaseBundle([...externals.keys()], STAGE);

  if (!bundled.success) {
    releaseFail(`The service did not bundle:\n${bundled.logs.map(String).join('\n')}`);
  }

  releaseStep('Copying those packages and what they depend on');
  releaseCopy(externals);

  const builtins = new Set(builtinModules);

  // Whatever the bundle still loads from outside itself must be built into Bun or copied beside it.
  for (const [input, { imports }] of Object.entries(releaseMetafile.parse(bundled.metafile).inputs)) {
    for (const { path } of imports.filter((entry) => entry.external)) {
      const isBuiltin = path.startsWith('node:') || path.startsWith('bun:') || path === 'bun' || builtins.has(path);

      if (!isBuiltin && !releaseResolves(path) && !releaseIsOptional(resolve(input), path)) {
        releaseFail(`${input} loads ${path}, which is neither inside the bundle nor copied beside it`);
      }
    }
  }

  releaseStep('Building the page');
  await serviceWebWrite(join(STAGE, 'web'));

  releaseStep('Copying the official modules, the core skills and the module-building notes');

  const modules = releaseOfficialModules();

  for (const id of modules) {
    cpSync(join(ROOT, 'modules', id), join(STAGE, 'modules', id), {
      recursive: true,
      filter: (source) => basename(source) !== 'node_modules' && !basename(source).startsWith('.'),
    });
  }

  for (const id of readdirSync(join(ROOT, 'connectors')).filter((name) => existsSync(join(ROOT, 'connectors', name, 'connector.ts')))) {
    cpSync(join(ROOT, 'connectors', id, 'connector.ts'), join(STAGE, 'connectors', id, 'connector.ts'));
  }

  // Miolo's own registrations with Microsoft and GitHub: from the environment or the checkout's ignored connector-ids.json.
  // Only public ids are staged, never a secret: both sign-ins work with the id alone.
  const connectorIds = Object.fromEntries(['MIOLO_MICROSOFT_CLIENT_ID', 'MIOLO_GITHUB_CLIENT_ID'].flatMap((name) => {
    const value = process.env[name] ?? releaseConnectorIds()[name];

    return value ? [[name, value]] : [];
  }));

  if (!connectorIds.MIOLO_MICROSOFT_CLIENT_ID) {
    releaseFail('MIOLO_MICROSOFT_CLIENT_ID is missing: put it in connector-ids.json at the checkout root or in the environment, or the release ships without signing in to Microsoft.');
  }

  if (!connectorIds.MIOLO_GITHUB_CLIENT_ID) {
    releaseFail('MIOLO_GITHUB_CLIENT_ID is missing: put it in connector-ids.json at the checkout root or in the environment, or the release ships without the GitHub connection.');
  }

  writeFileSync(join(STAGE, 'connector-ids.json'), `${JSON.stringify(connectorIds, null, 2)}\n`);

  cpSync(join(ROOT, 'packages', 'agents', 'src', 'skills'), join(STAGE, 'skills'), { recursive: true });

  // A bot that builds modules reads the components and the module-kit's notes from these, and starts new modules
  // from the template, as in a checkout.
  for (const name of ['ui', 'module-kit', 'module-template']) {
    cpSync(join(ROOT, 'packages', name), join(STAGE_MODULES, '@miolo', name), {
      recursive: true,
      filter: (source) => basename(source) !== 'node_modules',
    });
  }

  const { version } = releaseManifest(WINDOW);

  const servicePackage = {
    name: 'miolo-service',
    private: true,
    version,
  };

  writeFileSync(join(STAGE, 'package.json'), `${JSON.stringify(servicePackage, null, 2)}\n`);

  releaseStep('Starting the bundled service once, and keeping its module builds');
  await releaseSmoke(modules);

  const pointing = releaseFiles(STAGE).filter((file) => readFileSync(file).includes(ROOT));

  if (pointing.length > 0) {
    releaseFail(`These files name this checkout's path:\n${pointing.map((file) => relative(STAGE, file)).join('\n')}`);
  }

  return releaseFiles(STAGE).reduce((total, file) => total + statSync(file).size, 0);
}
