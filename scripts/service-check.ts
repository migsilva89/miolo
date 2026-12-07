import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHECK_TIMEOUT_MS = 60_000;

const dataDir = mkdtempSync(join(tmpdir(), 'miolo-check-'));
const lockFile = join(dataDir, 'service.json');
const customDir = join(dataDir, 'custom', 'template');

cpSync(join(import.meta.dir, '..', 'packages', 'module-template'), customDir, { recursive: true, filter: (source) => !source.includes('node_modules') });
writeFileSync(join(dataDir, 'miolo.json'), JSON.stringify({ moduleDirs: [join(dataDir, 'custom')], customModulesEnabled: true }));

const service = Bun.spawn(['bun', join(import.meta.dir, '..', 'apps', 'service', 'src', 'main.ts')], {
  env: { ...process.env, MIOLO_DATA_DIR: dataDir },
  stdout: 'inherit',
  stderr: 'inherit',
});

const deadline = Date.now() + CHECK_TIMEOUT_MS;

async function checkWaitForLock(): Promise<boolean> {
  if (existsSync(lockFile)) {
    return true;
  }

  if (Date.now() >= deadline) {
    return false;
  }

  await Bun.sleep(200);

  return checkWaitForLock();
}

// The service is stopped however the check ends, so a failed check leaves nothing running.
async function checkRun() {
  try {
    if (!await checkWaitForLock()) {
      throw new Error('The service did not start');
    }

    const { port, token }: { port: number; token: string } = JSON.parse(readFileSync(lockFile, 'utf8'));

    const call = async (path: string, json: object, authorization: string | null = `Bearer ${token}`) => fetch(`http://127.0.0.1:${port}/rpc/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) },
      body: JSON.stringify({ json }),
    });

    const refused = await call('instances/list', {}, null);
    const empty = await (await call('instances/list', {})).text();

    await call('instances/add', { module: 'hello' });

    const listed = await (await call('instances/list', {})).text();

    await call('instances/add', { module: 'template' });
    await call('secrets/set', {
      instanceId: 'template',
      key: 'token',
      value: 'check-secret',
    });

    const custom = await (await call('instances/list', {})).text();

    await call('settings/set', { instanceId: 'template', values: { greeting: 'Checked' } });

    const changed = await (await call('instances/list', {})).text();
    const saved = readFileSync(join(dataDir, 'miolo.json'), 'utf8');

    await call('secrets/set', {
      instanceId: 'template',
      key: 'token',
      value: null,
    });

    const cleared = await (await call('instances/list', {})).text();

    return { refused, empty, listed, custom, changed, saved, cleared };
  } finally {
    service.kill();
    await service.exited;
  }
}

const { refused, empty, listed, custom, changed, saved, cleared } = await checkRun();

const failures = [
  refused.status === 401 ? undefined : `a request without the token got ${refused.status}`,
  empty.includes('"json":[]') ? undefined : `a new data folder did not start empty: ${empty}`,
  listed.includes('"module":"hello"') ? undefined : `hello is not listed: ${listed}`,
  custom.includes('Hello from Template (token set)') ? undefined : `a module from outside Miolo did not run in its own process: ${custom}`,
  changed.includes('Checked from Template (token set)') ? undefined : `settings or secret did not reach the state: ${changed}`,
  saved.includes('check-secret') ? 'the secret was written to miolo.json' : undefined,
  cleared.includes('token set') ? `the secret was not deleted: ${cleared}` : undefined,
].filter(Boolean);

if (failures.length > 0) {
  throw new Error(`Service check failed: ${failures.join('; ')}`);
}

console.log('Service check passed: token, list, settings, secret store and delete, a module in its own process');
