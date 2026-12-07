import { BrowserView, Session, Utils } from 'electrobun/main';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { BrowserWindow, ElectrobunEvent } from 'electrobun/main';

const WINDOW_BROWSER_CLEAR_WAIT_MS = 100;

const WINDOW_BROWSER_CLEAR_TRIES = 50;

// macOS: each space browser is Chromium (CEF), which keeps a partition's logins in its own folder under the
// window's user data. Electrobun's Session reaches only WKWebView stores there, so the folder itself goes,
// once the page has closed every view on it.
async function windowBrowserClearCef(partition: string, triesLeft: number): Promise<void> {
  if (triesLeft > 0 && BrowserView.getAll().some((view) => view.partition === partition)) {
    await Bun.sleep(WINDOW_BROWSER_CLEAR_WAIT_MS);

    return windowBrowserClearCef(partition, triesLeft - 1);
  }

  await rm(join(Utils.paths.userData, 'CEF', partition.replace(/^persist:/u, '')), { recursive: true, force: true });
}

// How long after the page says it is removing a view the window refuses a close request. CEF's usually arrives within
// milliseconds, but at start, with the service and every warm-up view loading, it once came late enough to win, and
// the main window hid behind the dock (0.1.38, 2026-12-02); three seconds leaves it room.
const WINDOW_BROWSER_CLOSING_MS = 3_000;

let windowBrowserClosingUntil = 0;

export function windowBrowserClosing() {
  windowBrowserClosingUntil = Date.now() + WINDOW_BROWSER_CLOSING_MS;
}

// macOS: Electrobun 2.0.2 lets CEF close a browser's top-level window when the browser closes, so removing any
// space browser's view asks the Miolo window to close, and the app quits. The page says when it removes a view
// (`browserClosing`), and the window refuses a close request in the second after; the owner's own close comes
// with no removal and goes through. WebView2 needs none of this.
export function windowBrowserGuard(windowMain: BrowserWindow) {
  if (process.platform !== 'darwin') {
    return;
  }

  windowMain.on('will-close', (event: unknown) => {
    if (Date.now() < windowBrowserClosingUntil) {
      // SAFETY: Electrobun hands every window event handler its ElectrobunEvent; a `will-close` answered with `allow: false` keeps the window.
      (event as ElectrobunEvent<unknown, { allow: boolean }>).response = { allow: false };
    }
  });
}

export function windowBrowserForget(partition: string) {
  if (process.platform === 'darwin') {
    void windowBrowserClearCef(partition, WINDOW_BROWSER_CLEAR_TRIES).catch(() => undefined);

    return;
  }

  // Windows: WebView2's partitions are reached through Electrobun's Session. Each storage type is named,
  // since Electrobun's 'all' once left a partition's local storage behind.
  const session = Session.fromPartition(partition);

  session.cookies.clear();
  session.clearStorageData(['localStorage', 'sessionStorage', 'indexedDB', 'cache', 'webSQL']);
}
