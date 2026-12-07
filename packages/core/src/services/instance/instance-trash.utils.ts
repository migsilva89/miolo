import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { configTrashEntry, configTrashPending } from '../../types/config.types';
import { INSTANCE_MOVE_TRIES, INSTANCE_MOVE_WAIT_MS, INSTANCE_REMOVALS_LOG, INSTANCE_TRASH, INSTANCE_TRASH_DATA, INSTANCE_TRASH_ENTRY, INSTANCE_TRASH_PENDING } from './instance.constants';
import type * as InstanceTypes from '../../types/instance.types';
import type * as ContractsTypes from '@miolo/contracts';

export function instanceTrashDir(dataDir: string, trashId: string): string {
  return join(dataDir, INSTANCE_TRASH, trashId);
}

export function instanceTrashData(dataDir: string, trashId: string): string {
  return join(instanceTrashDir(dataDir, trashId), INSTANCE_TRASH_DATA);
}

export function instanceTrashNewId(kind: InstanceTypes.InstanceTrashEntry['kind']): string {
  return `${kind}-${Date.now()}-${randomBytes(3).toString('hex')}`;
}

export function instanceTrashWrite(dataDir: string, trashId: string, entry: InstanceTypes.InstanceTrashEntry): void {
  const dir = instanceTrashDir(dataDir, trashId);

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, INSTANCE_TRASH_ENTRY), JSON.stringify(entry, null, 2));
}

export function instanceTrashRead(dataDir: string, trashId: string): InstanceTypes.InstanceTrashEntry | null {
  try {
    const parsed = configTrashEntry.safeParse(JSON.parse(readFileSync(join(instanceTrashDir(dataDir, trashId), INSTANCE_TRASH_ENTRY), 'utf8')));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function instanceTrashLabel({ modules }: Pick<InstanceTypes.InstanceServiceDeps, 'modules'>, entry: InstanceTypes.InstanceTrashEntry): string {
  if (entry.kind === 'bot') {
    return entry.bot.name;
  }

  return entry.instance.label ?? modules.get(entry.instance.module)?.definition.name ?? entry.instance.module;
}

export function instanceTrashIds(dataDir: string): string[] {
  const root = join(dataDir, INSTANCE_TRASH);

  return existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) : [];
}

function instanceTrashPendingList(dataDir: string): { from: string; to: string }[] {
  const list = join(dataDir, INSTANCE_TRASH_PENDING);

  return existsSync(list) ? configTrashPending.parse(JSON.parse(readFileSync(list, 'utf8'))) : [];
}

function instanceTrashPendingAdd(dataDir: string, move: { from: string; to: string }): void {
  const moves = instanceTrashPendingList(dataDir);

  writeFileSync(join(dataDir, INSTANCE_TRASH_PENDING), JSON.stringify([...moves.filter((pending) => pending.from !== move.from), move]));
}

export function instanceTrashPendingFrom(dataDir: string, to: string): string | null {
  return instanceTrashPendingList(dataDir).find((pending) => pending.to === to)?.from ?? null;
}

export function instanceTrashPendingDrop(dataDir: string, to: string): void {
  const moves = instanceTrashPendingList(dataDir);

  if (moves.some((pending) => pending.to === to)) {
    writeFileSync(join(dataDir, INSTANCE_TRASH_PENDING), JSON.stringify(moves.filter((pending) => pending.to !== to)));
  }
}

export async function instanceTrashMove(dataDir: string, from: string, to: string): Promise<void> {
  mkdirSync(dirname(to), { recursive: true });

  if (!existsSync(from)) {
    mkdirSync(to, { recursive: true });

    return;
  }

  const instanceTrashTry = async (triesLeft: number): Promise<void> => {
    try {
      renameSync(from, to);
    } catch {
      if (triesLeft <= 1) {
        instanceTrashPendingAdd(dataDir, { from, to });

        return;
      }

      await Bun.sleep(INSTANCE_MOVE_WAIT_MS);
      await instanceTrashTry(triesLeft - 1);
    }
  };

  await instanceTrashTry(INSTANCE_MOVE_TRIES);
}

export function instanceTrashLog(dataDir: string, line: InstanceTypes.InstanceRemovalLine): void {
  const file = join(dataDir, ...INSTANCE_REMOVALS_LOG);

  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), ...line })}\n`);
}

export async function instanceTrashSecretsMove(
  { secrets }: Pick<InstanceTypes.InstanceServiceDeps, 'secrets'>,
  from: { instanceId: string; keys: string[] },
  to: { instanceId: string; keys: string[] },
): Promise<void> {
  const { set, clear } = secrets.actions;
  const values = await Promise.all(from.keys.map(async (key) => secrets.queries.get({ instanceId: from.instanceId, key })));

  await Promise.all(values.map(async (value, index) => (value === null ? undefined : set({
    instanceId: to.instanceId,
    key: to.keys[index],
    value,
  }))));
  await clear(from);
}

export function instanceTrashScreen(headers: Headers | undefined): ContractsTypes.TrashBy {
  const userAgent = headers?.get('user-agent') ?? null;
  const host = headers?.get('host') ?? null;
  const forwardedFor = headers?.get('x-forwarded-for') ?? null;
  const tailscaleUser = headers?.get('tailscale-user-login') ?? null;
  const isLocal = host === null || /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/u.test(host);
  const isPhone = userAgent !== null && /iPhone|iPad|Android|Mobile/u.test(userAgent);
  const isHere = isLocal && forwardedFor === null;
  const where = host && !isHere ? ` (${host})` : '';
  let screen = isHere ? 'this computer' : `another device${where}`;

  if (isPhone) {
    screen = `a phone${where}`;
  }

  return {
    by: 'window',
    screen,
    userAgent,
    host,
    forwardedFor,
    tailscaleUser,
  };
}
