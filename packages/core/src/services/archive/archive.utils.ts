import { ATTACHMENT_FOLDER, BOT_STORAGE_CHAT_FILES } from '@miolo/agents';
import { backupRestored, INSTANCE_IMPORT_MAX_BYTES } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { Database } from 'bun:sqlite';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { closeSync, existsSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { configArchive, configCopies, configKeysLocked, configKeysOpen } from '../../types/config.types';
import { ARCHIVE_BOT_LEFT_OUT, ARCHIVE_CHECK_BATCH, ARCHIVE_COPIES, ARCHIVE_COPY_BUSY, ARCHIVE_COPY_INSIDE, ARCHIVE_COPY_NO_FOLDER, ARCHIVE_COPY_RETRY_MS, ARCHIVE_COPY_UNREACHABLE, ARCHIVE_DATA, ARCHIVE_KEYS, ARCHIVE_KEYS_COST, ARCHIVE_KEYS_IV, ARCHIVE_KEYS_LENGTH, ARCHIVE_KEYS_MAXMEM, ARCHIVE_KEYS_SALT, ARCHIVE_KEYS_TAG, ARCHIVE_LEFT_OUT_ENDINGS, ARCHIVE_MANIFEST, ARCHIVE_REBUILT_FOLDERS, ARCHIVE_RENAME_TRIES, ARCHIVE_RENAME_WAIT_MS, ARCHIVE_RESTORE_UNDO, ARCHIVE_RESTORED, ARCHIVE_SECRET_NAME, ARCHIVE_SQLITE_HEADER, ARCHIVE_TOO_BIG } from './archive.constants';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ConfigTypes from '../../types/config.types';
import type * as ContractsTypes from '@miolo/contracts';
import type { z } from 'zod';

function archiveLeftOut(parts: string[], chats: boolean): boolean {
  const name = parts.at(-1) ?? '';
  const botPart = parts.length >= 3 && parts.at(-3) === 'bots' ? name : null;

  if (ARCHIVE_LEFT_OUT_ENDINGS.some((ending) => name.endsWith(ending))) {
    return true;
  }

  if (botPart === null) {
    return false;
  }

  return ARCHIVE_BOT_LEFT_OUT.includes(botPart) || (!chats && [...BOT_STORAGE_CHAT_FILES, ATTACHMENT_FOLDER].includes(botPart));
}

export function archiveWalk(root: string, parts: string[], walk: ArchiveTypes.ArchiveWalk): string[][] {
  const { chats, leftOut, isKept = () => true, rebuilt = ARCHIVE_REBUILT_FOLDERS } = walk;

  return readdirSync(join(root, ...parts), { withFileTypes: true }).flatMap((entry) => {
    const next = [...parts, entry.name];

    if (!isKept(next) || archiveLeftOut(next, chats)) {
      return [];
    }

    if (ARCHIVE_SECRET_NAME.test(entry.name) || (entry.isDirectory() && rebuilt.includes(entry.name))) {
      leftOut.push(next.join('/'));

      return [];
    }

    if (entry.isDirectory()) {
      return archiveWalk(root, next, walk);
    }

    return entry.isFile() ? [next] : [];
  });
}

function archiveTooBig(dir: string, files: string[][]): void {
  const sizes = new Map<string, number>();
  let total = 0;

  for (const parts of files) {
    const size = statSync(join(dir, ...parts)).size;
    const folder = parts.slice(0, Math.min(3, parts.length - 1)).join('/') || parts.join('/');

    total += size;
    sizes.set(folder, (sizes.get(folder) ?? 0) + size);
  }

  if (total <= INSTANCE_IMPORT_MAX_BYTES) {
    return;
  }

  const largest = [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([folder, size]) => `${folder} (${Math.round(size / 1024 ** 2)} MB)`);

  throw new Errors.VALIDATION_ERROR({ fields: { instanceId: { message: `${ARCHIVE_TOO_BIG} ${largest.join(', ')}.` } } });
}

async function archiveFileBytes(path: string, scratch: string): Promise<Uint8Array> {
  const file = Bun.file(path);
  const header = await file.slice(0, ARCHIVE_SQLITE_HEADER.length).text();

  if (header !== ARCHIVE_SQLITE_HEADER) {
    return file.bytes();
  }

  const copy = join(scratch, `${crypto.randomUUID()}.sqlite`);

  archiveSqliteCopy(path, copy);

  return Bun.file(copy).bytes();
}

export function archiveSqliteCopy(from: string, to: string): void {
  const database = new Database(from, { readwrite: true });

  try {
    database.run('VACUUM INTO ?', [to]);
  } finally {
    database.close();
  }
}

export async function archiveFolderEntries(dir: string, chats: boolean): Promise<ArchiveTypes.ArchiveEntries> {
  if (!existsSync(dir)) {
    return { entries: {}, leftOut: [] };
  }

  const leftOut: string[] = [];
  const files = archiveWalk(dir, [], { chats, leftOut });

  archiveTooBig(dir, files);

  const scratch = mkdtempSync(join(tmpdir(), 'miolo-export-'));

  try {
    const entries = await Promise.all(files.map(async (parts) => [
      [ARCHIVE_DATA, ...parts].join('/'),
      await archiveFileBytes(join(dir, ...parts), scratch),
    ] as const));

    return { entries: Object.fromEntries(entries), leftOut };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function archiveSafeName(name: string): string[] | null {
  const parts = name.split('/');

  if (parts[0] !== ARCHIVE_DATA || parts.length < 2) {
    return null;
  }

  const rest = parts.slice(1);

  return rest.every((part) => part.length > 0 && part !== '.' && part !== '..' && !/[\\:\0]/u.test(part)) ? rest : null;
}

function archiveRefuse(message: string): never {
  throw new Errors.VALIDATION_ERROR({ fields: { file: { message } } });
}

export async function archiveRead(bytes: Uint8Array): Promise<ArchiveTypes.ArchiveRead> {
  const all = await new Bun.Archive(bytes).files().catch(() => archiveRefuse('This is not a Miolo space file.'));
  const manifestFile = all.get(ARCHIVE_MANIFEST);
  const manifest = configArchive.safeParse(manifestFile ? await manifestFile.json().catch(() => null) : null);

  if (!manifest.success) {
    archiveRefuse('This is not a Miolo space file, or it was made by a newer Miolo.');
  }

  const files = new Map<string, Blob>();

  for (const [name, file] of all) {
    if (name === ARCHIVE_MANIFEST) {
      continue;
    }

    const parts = archiveSafeName(name);

    if (!parts) {
      archiveRefuse(`The file holds an entry outside the space ("${name}"), so it is not imported.`);
    }

    files.set(parts.join('/'), file);
  }

  return { manifest: manifest.data, files };
}

export async function archiveHash(path: string): Promise<{ size: number; sha256: string }> {
  const hasher = new Bun.CryptoHasher('sha256');
  let size = 0;

  for await (const chunk of Bun.file(path).stream()) {
    hasher.update(chunk);
    size += chunk.byteLength;
  }

  return { size, sha256: hasher.digest('hex') };
}

export function archiveIsSqlite(path: string): boolean {
  const header = Buffer.alloc(ARCHIVE_SQLITE_HEADER.length);
  const handle = openSync(path, 'r');

  try {
    readSync(handle, header, 0, header.length, 0);
  } finally {
    closeSync(handle);
  }

  return header.toString('latin1') === ARCHIVE_SQLITE_HEADER;
}

function archiveSqliteHealthy(path: string): boolean {
  const database = new Database(path, { readonly: true });

  try {
    return database.query<{ integrity_check: string }, []>('PRAGMA integrity_check').get()?.integrity_check === 'ok';
  } finally {
    database.close();
  }
}

export async function archiveCopyCheck(dir: string, manifest: ConfigTypes.ConfigCopyManifest): Promise<string | null> {
  if (manifest.keys) {
    const keys = existsSync(join(dir, ARCHIVE_KEYS)) ? await archiveHash(join(dir, ARCHIVE_KEYS)) : null;

    if (keys?.sha256 !== manifest.keys.sha256) {
      return 'the keys file is missing or damaged';
    }
  }

  const archiveCheckFile = async (file: ConfigTypes.ConfigCopyManifest['files'][number]): Promise<string | null> => {
    const path = join(dir, ARCHIVE_DATA, ...file.path.split('/'));

    if (!existsSync(path)) {
      return `${file.path} is missing`;
    }

    const found = await archiveHash(path);

    if (found.size !== file.size || found.sha256 !== file.sha256) {
      return `${file.path} is damaged`;
    }

    return archiveIsSqlite(path) && !archiveSqliteHealthy(path) ? `${file.path} is a damaged database` : null;
  };

  const archiveCheckBatches = async (left: ConfigTypes.ConfigCopyManifest['files']): Promise<string | null> => {
    if (left.length === 0) {
      return null;
    }

    const problems = await Promise.all(left.slice(0, ARCHIVE_CHECK_BATCH).map(archiveCheckFile));

    await Bun.sleep(0);

    return problems.find((problem) => problem !== null) ?? archiveCheckBatches(left.slice(ARCHIVE_CHECK_BATCH));
  };

  return archiveCheckBatches(manifest.files);
}

export function archiveIsInside(dataDir: string, folder: string): boolean {
  const archiveReal = (path: string) => {
    const found = existsSync(path) ? realpathSync(path) : resolve(path);

    return process.platform === 'linux' ? found : found.toLowerCase();
  };

  const inside = relative(archiveReal(dataDir), archiveReal(folder));

  return inside === '' || (!inside.startsWith('..') && !isAbsolute(inside));
}

export function archiveCopyName(at: Date): string {
  const archivePad = (value: number) => String(value).padStart(2, '0');

  return `Miolo ${at.getFullYear()}-${archivePad(at.getMonth() + 1)}-${archivePad(at.getDate())} ${archivePad(at.getHours())}.${archivePad(at.getMinutes())}`;
}

export function archiveRestored(dataDir: string, since: number): ContractsTypes.BackupRestored | null {
  const restored = archiveReadJson(join(dataDir, ...ARCHIVE_RESTORED), backupRestored);

  return restored && restored.at >= since ? restored : null;
}

export function archiveReadJson<T>(path: string, schema: z.ZodType<T>): T | null {
  try {
    return schema.safeParse(JSON.parse(readFileSync(path, 'utf8'))).data ?? null;
  } catch {
    return null;
  }
}

function archiveKeyOf(phrase: string, salt: Buffer, cost: number): Buffer {
  return scryptSync(phrase.normalize('NFKC'), salt, ARCHIVE_KEYS_LENGTH, { N: cost, maxmem: ARCHIVE_KEYS_MAXMEM });
}

export function archiveKeysLock(open: ConfigTypes.ConfigKeysOpen, phrase: string): string {
  const salt = randomBytes(ARCHIVE_KEYS_SALT);
  const iv = randomBytes(ARCHIVE_KEYS_IV);
  const cipher = createCipheriv('aes-256-gcm', archiveKeyOf(phrase, salt, ARCHIVE_KEYS_COST), iv, { authTagLength: ARCHIVE_KEYS_TAG });
  const data = Buffer.concat([cipher.update(JSON.stringify(open), 'utf8'), cipher.final()]);

  return JSON.stringify({
    cost: ARCHIVE_KEYS_COST,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  });
}

export function archiveKeysOpen(path: string, phrase: string): ConfigTypes.ConfigKeysOpen | null {
  const locked = archiveReadJson(path, configKeysLocked);

  if (!locked) {
    return null;
  }

  try {
    const key = archiveKeyOf(phrase, Buffer.from(locked.salt, 'base64'), locked.cost);
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(locked.iv, 'base64'), { authTagLength: ARCHIVE_KEYS_TAG });

    decipher.setAuthTag(Buffer.from(locked.tag, 'base64'));

    const plain = Buffer.concat([decipher.update(Buffer.from(locked.data, 'base64')), decipher.final()]).toString('utf8');

    return configKeysOpen.safeParse(JSON.parse(plain)).data ?? null;
  } catch {
    return null;
  }
}

export function archiveUndoTarget({ instanceId, key }: ArchiveTypes.ArchiveSecretTarget): ArchiveTypes.ArchiveSecretTarget {
  return { instanceId: ARCHIVE_RESTORE_UNDO, key: `${instanceId}.${key}` };
}

export async function archiveRenameRetry(from: string, to: string, triesLeft = ARCHIVE_RENAME_TRIES): Promise<void> {
  try {
    renameSync(from, to);
  } catch (error) {
    if (triesLeft <= 1) {
      throw error;
    }

    await Bun.sleep(ARCHIVE_RENAME_WAIT_MS);
    await archiveRenameRetry(from, to, triesLeft - 1);
  }
}

export function archiveCopiesRead(dataDir: string): ConfigTypes.ConfigCopies {
  return archiveReadJson(join(dataDir, ARCHIVE_COPIES), configCopies) ?? configCopies.parse({});
}

export function archiveCopiesWrite(dataDir: string, copies: ConfigTypes.ConfigCopies): void {
  const file = join(dataDir, ARCHIVE_COPIES);

  writeFileSync(`${file}.tmp`, `${JSON.stringify(copies, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

export function archiveCopyFolderProblem(dataDir: string, folder: string | null): string | null {
  if (folder === null) {
    return ARCHIVE_COPY_NO_FOLDER;
  }

  if (!existsSync(folder)) {
    return ARCHIVE_COPY_UNREACHABLE;
  }

  return archiveIsInside(dataDir, folder) ? ARCHIVE_COPY_INSIDE : null;
}

export async function archiveCopyAlone<T>(guard: ArchiveTypes.ArchiveCopyGuard, work: ArchiveTypes.ArchiveCopyWork<T>): Promise<T> {
  if (guard.isBusy) {
    throw new Errors.VALIDATION_ERROR({ fields: { folder: { message: ARCHIVE_COPY_BUSY } } });
  }

  guard.isBusy = true;

  try {
    return await work();
  } finally {
    guard.isBusy = false;
  }
}

export function archiveCopyDue({ schedule, last, lastGoodAt }: ConfigTypes.ConfigCopies, now: number): boolean {
  if (!schedule.on || schedule.folder === null) {
    return false;
  }

  const [hours = 0, minutes = 0] = schedule.time.split(':').map(Number);
  const slot = new Date(now);

  slot.setHours(hours, minutes, 0, 0);

  if (slot.getTime() > now) {
    slot.setDate(slot.getDate() - 1);
  }

  return lastGoodAt < slot.getTime() && (last === null || last.isOk || now - last.at >= ARCHIVE_COPY_RETRY_MS);
}
