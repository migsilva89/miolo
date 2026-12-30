import { BROWSER_PARTITION_PREFIX } from '@miolo/contracts';
import { app, safeStorage } from 'electron';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { LoginList } from '@miolo/contracts';

// How a space's browser folder starts; the rest is the space.
const WINDOW_LOGIN_SPACE = BROWSER_PARTITION_PREFIX.replace('persist:', '');

const windowLoginFile = z.object({
  logins: z.array(z.object({
    origin: z.string(),
    user: z.string(),
    password: z.string(),
    savedAt: z.number(),
    // When each space last signed in with it, so a space is offered its own account first.
    usedIn: z.record(z.string(), z.number()),
  })),
  never: z.array(z.string()),
});

type WindowLoginFile = z.infer<typeof windowLoginFile>;

function windowLoginPath(): string {
  return join(app.getPath('userData'), 'logins.json');
}

function windowLoginRead(): WindowLoginFile {
  try {
    return windowLoginFile.parse(JSON.parse(readFileSync(windowLoginPath(), 'utf8')));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return { logins: [], never: [] };
    }

    throw error;
  }
}

function windowLoginWrite(file: WindowLoginFile): void {
  const path = windowLoginPath();

  writeFileSync(`${path}.new`, JSON.stringify(file), { mode: 0o600 });
  renameSync(`${path}.new`, path);
}

export async function windowLoginIsAvailable(): Promise<boolean> {
  return safeStorage.isAsyncEncryptionAvailable();
}

// The spaces that saved it or signed in with it, the latest first.
function windowLoginSpaces(usedIn: Record<string, number>): string[] {
  return Object.entries(usedIn).sort(([, a], [, b]) => b - a).map(([space]) => space.replace(WINDOW_LOGIN_SPACE, ''));
}

// What Settings shows: sites, names and spaces, never a password.
export async function windowLoginList(): Promise<LoginList> {
  const { logins, never } = windowLoginRead();

  return {
    isAvailable: await windowLoginIsAvailable(),
    logins: logins.map(({ origin, user, savedAt, usedIn }) => ({
      origin,
      user,
      savedAt,
      spaces: windowLoginSpaces(usedIn),
    })),
    never,
  };
}

export function windowLoginUsers(origin: string, space: string): string[] {
  const logins = windowLoginRead().logins.filter((login) => login.origin === origin);

  return logins.sort((a, b) => (b.usedIn[space] ?? 0) - (a.usedIn[space] ?? 0) || b.savedAt - a.savedAt).map(({ user }) => user);
}

export function windowLoginUsed(origin: string, user: string, space: string): void {
  const { logins, never } = windowLoginRead();

  windowLoginWrite({
    logins: logins.map((login) => (login.origin === origin && login.user === user ? { ...login, usedIn: { ...login.usedIn, [space]: Date.now() } } : login)),
    never,
  });
}

export async function windowLoginPassword(origin: string, user: string): Promise<string | null> {
  const login = windowLoginRead().logins.find((each) => each.origin === origin && each.user === user);

  if (!login) {
    return null;
  }

  const { result } = await safeStorage.decryptStringAsync(Buffer.from(login.password, 'base64'));

  return result;
}

export function windowLoginIsNever(origin: string): boolean {
  return windowLoginRead().never.includes(origin);
}

export async function windowLoginSave(login: { origin: string; user: string; password: string }, space: string): Promise<void> {
  const { origin, user, password } = login;
  // Locked first, so the file is read and written in one go.
  const locked = await safeStorage.encryptStringAsync(password);
  const { logins, never } = windowLoginRead();
  const known = logins.find((each) => each.origin === origin && each.user === user);

  windowLoginWrite({
    logins: [
      ...logins.filter((each) => each !== known),
      {
        origin,
        user,
        password: locked.toString('base64'),
        savedAt: Date.now(),
        usedIn: { ...known?.usedIn, [space]: Date.now() },
      },
    ],
    never,
  });
}

export function windowLoginRemove(origin: string, user: string): void {
  const { logins, never } = windowLoginRead();

  windowLoginWrite({ logins: logins.filter((login) => login.origin !== origin || login.user !== user), never });
}

export function windowLoginNever(origin: string, isNever: boolean): void {
  const { logins, never } = windowLoginRead();

  windowLoginWrite({ logins, never: [...never.filter((each) => each !== origin), ...isNever ? [origin] : []] });
}
