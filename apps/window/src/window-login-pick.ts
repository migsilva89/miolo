import { Menu } from 'electron';
import type { BrowserWindow } from 'electron';

// The menu closes a moment before it says which line was pressed.
const WINDOW_LOGIN_CLOSED_MS = 200;

// On Windows a single "&" underlines the next letter.
function windowLoginLabel(text: string): string {
  return text.replaceAll('&', '&&');
}

// Which account to fill in is asked in a menu of the system, never in the page: a space's code runs in Miolo's page, so
// it could draw a button over another one, or wait for any click and answer for the owner. It cannot press this.
export async function windowLoginPick(window: BrowserWindow, host: string, users: string[]): Promise<string | null> {
  const { promise, resolve } = Promise.withResolvers<string | null>();

  Menu.buildFromTemplate([
    { label: windowLoginLabel(`Sign in to ${host} as`), enabled: false },
    ...users.map((user) => ({ label: windowLoginLabel(user || 'the saved password'), click: () => resolve(user) })),
  ]).popup({ window, callback: () => setTimeout(() => resolve(null), WINDOW_LOGIN_CLOSED_MS) });

  return promise;
}
