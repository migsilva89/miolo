import { BROWSER_LINK_EVENT, windowMessage } from '@miolo/contracts';
import { BrowserWindow, ipcMain } from 'electron';
import { join } from 'node:path';
import { setTimeout as windowPagePause } from 'node:timers/promises';
import { windowPressIs } from './window-press';
import { WINDOW_CHANNEL } from './window.constants';
import type { WindowMessage } from '@miolo/contracts';
import type { BrowserWindowConstructorOptions, IpcMainInvokeEvent, WebContents } from 'electron';

// Miolo's own windows: the main one, the dock and the quick note. Only their pages, and only while they show the
// service's own address, may ask the window for anything (window-preload.ts gives them the way to ask).
const windowPages = new Set<number>();

// How long after a click or a key in one of Miolo's own windows it still counts as the owner's doing.
const WINDOW_PRESSED_MS = 2000;

const WINDOW_CRASHED_MS = 30_000;

const WINDOW_LOAD_AGAIN_MS = 1000;

const WINDOW_LOAD_TRIES = 15;

// The address each window was last sent to, so an older load does not try again over it.
const windowPageLoads = new WeakMap<BrowserWindow, string>();

const windowPagePressed = { at: 0 };

const windowPageService: { origin: string | null } = { origin: null };

function windowPageServiceSet(url: string): void {
  windowPageService.origin = new URL(url).origin;
}

export function windowPageTell(contents: WebContents, event: string, detail: unknown): void {
  if (!contents.isDestroyed()) {
    contents.send(WINDOW_CHANNEL, event, detail);
  }
}

function windowPageIsOwn(contents: WebContents | null): boolean {
  return contents !== null && windowPages.has(contents.id);
}

// Real input only: a click a page's own code makes up never comes through here.
export function windowPageWasPressed(): boolean {
  return Date.now() - windowPagePressed.at < WINDOW_PRESSED_MS;
}

export function windowPageIsService(address: string): boolean {
  return URL.canParse(address) && new URL(address).origin === windowPageService.origin;
}

function windowPageMayAsk(event: IpcMainInvokeEvent): boolean {
  const frame = event.senderFrame;

  return windowPageIsOwn(event.sender) && frame !== null && frame === event.sender.mainFrame && windowPageIsService(frame.url);
}

export function windowPageAnswer(answer: (message: ReturnType<typeof windowMessage.parse>) => Promise<unknown>): void {
  ipcMain.handle(WINDOW_CHANNEL, async (event, message: WindowMessage) => {
    if (!windowPageMayAsk(event)) {
      throw new Error('Only a Miolo page may ask its window');
    }

    return answer(windowMessage.parse(message));
  });
}

export function windowPageCreate(options: BrowserWindowConstructorOptions, isBrowser = false): BrowserWindow {
  const window = new BrowserWindow({
    ...options,
    // The first click on a Miolo window that is not in front does what it says, instead of only bringing Miolo forward.
    acceptFirstMouse: true,
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: isBrowser,
      backgroundThrottling: false,
      spellcheck: true,
    },
  });

  const { webContents } = window;

  windowPages.add(webContents.id);
  webContents.on('input-event', (_event, input) => {
    if (windowPressIs(input)) {
      windowPagePressed.at = Date.now();
    }
  });
  webContents.once('destroyed', () => windowPages.delete(webContents.id));

  // A page that crashed comes back by itself, but not in a circle.
  const crashed = { at: 0 };

  webContents.on('render-process-gone', (_event, { reason }) => {
    console.error('[window] A Miolo page stopped:', reason);

    if (reason !== 'clean-exit' && Date.now() - crashed.at > WINDOW_CRASHED_MS) {
      crashed.at = Date.now();
      webContents.reload();
    }
  });

  // A link in a Miolo page never replaces the page: it opens in the space's browser, which the page decides.
  webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/iu.test(url)) {
      windowPageTell(webContents, BROWSER_LINK_EVENT, url);
    }

    return { action: 'deny' };
  });

  webContents.on('will-navigate', (event) => {
    if (!windowPageIsService(event.url)) {
      event.preventDefault();
    }
  });

  return window;
}

export function windowPageHtml(window: BrowserWindow, html: string): void {
  void window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch(() => undefined);
}

async function windowPageLoadTry(window: BrowserWindow, url: string, left: number): Promise<void> {
  const error: unknown = await window.loadURL(url).then(() => null, (failure: unknown) => failure);

  if (error === null) {
    return;
  }

  // The address carries the service's token, so only the reason is written down.
  console.error('[window] A page did not load:', error instanceof Error && 'code' in error ? error.code : 'unknown');
  await windowPagePause(WINDOW_LOAD_AGAIN_MS);

  if (window.isDestroyed() || left === 0 || windowPageLoads.get(window) !== url) {
    return;
  }

  // The service answers this address with another one, so a window still on it has nothing to show.
  const { pathname, origin } = new URL(window.webContents.getURL() || url);

  if (origin === new URL(url).origin && pathname !== new URL(url).pathname) {
    return;
  }

  return windowPageLoadTry(window, url, left - 1);
}

// A load is cut short when the service restarts or another load starts: the one that follows shows the page, and a load
// that failed with nothing after it is tried again, or the window would stay empty.
export function windowPageLoad(window: BrowserWindow, url: string): void {
  windowPageServiceSet(url);
  windowPageLoads.set(window, url);
  void windowPageLoadTry(window, url, WINDOW_LOAD_TRIES);
}
