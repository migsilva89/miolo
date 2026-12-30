import { BROWSER_PARTITION_PREFIX, BROWSER_TAB_EVENT } from '@miolo/contracts';
import { app, dialog, session } from 'electron';
import { join } from 'node:path';
import { windowBrowserKey } from './window-browser-keys';
import { windowBrowserHost, windowBrowserPopup, windowBrowserPopupReady } from './window-browser-popup';
import { windowCdpIsActing } from './window-cdp';
import { windowDownloadWatch } from './window-download';
import { windowLoginWatch } from './window-login';
import { windowPageTell } from './window-page';
import { windowPermissionForget, windowPermissionWatch } from './window-permission';
import { windowPressWatch } from './window-press';
import type { BrowserTabEvent } from '@miolo/contracts';
import type { BrowserWindow, Session, WebContents } from 'electron';

// Held here: a session nobody holds is collected, and the listeners added to it go with it.
const windowBrowserSessions = new Map<string, Session>();

// Every space keeps its logins in a session of its own, which gets Miolo's rules for downloads and permissions once.
function windowBrowserSession(partition: string, windowMain: BrowserWindow, tell: (contents: WebContents, tab: BrowserTabEvent['tab']) => void): void {
  if (windowBrowserSessions.has(partition)) {
    return;
  }

  const space = session.fromPartition(partition);

  windowBrowserSessions.set(partition, space);
  windowPermissionWatch(space, partition, windowMain);
  windowDownloadWatch(space, tell);
}

// A space's browser is a <webview> in the main page. The page places it and draws the bars around it; everything a
// page inside could abuse is decided here: what it may load with, what it may open, and which keys Miolo keeps.
export function windowBrowserWatch(windowMain: BrowserWindow) {
  const windowBrowserTell = (contents: WebContents, tab: BrowserTabEvent['tab']) => {
    windowPageTell(windowMain.webContents, BROWSER_TAB_EVENT, { webviewId: contents.id, tab } satisfies BrowserTabEvent);
  };

  windowLoginWatch(windowBrowserTell);
  windowMain.webContents.on('will-attach-webview', (event, preferences, params) => {
    if (!String(params.partition).startsWith(BROWSER_PARTITION_PREFIX)) {
      event.preventDefault();

      return;
    }

    Object.assign(preferences, {
      // The only code of Miolo's beside a page: it sees sign-in forms, in a world the page cannot reach.
      preload: join(import.meta.dirname, 'login.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      webviewTag: false,
      backgroundThrottling: false,
      // Chromium's own PDF reader counts as a plugin.
      plugins: true,
    });
    windowBrowserSession(params.partition, windowMain, windowBrowserTell);
  });

  app.on('web-contents-created', (_created, contents) => {
    if (contents.getType() !== 'webview') {
      return;
    }

    // A page with unsaved work asks before it is left. Only the owner is asked: a tab a bot is working in just goes.
    contents.on('will-prevent-unload', (event) => {
      const isLeaving = !windowMain.isFocused() || windowCdpIsActing(contents) || dialog.showMessageBoxSync(windowMain, {
        type: 'question',
        message: 'Leave this page?',
        detail: 'Changes you made may not be saved.',
        buttons: ['Leave', 'Stay'],
        defaultId: 1,
        cancelId: 1,
      }) === 0;

      if (isLeaving) {
        event.preventDefault();
      }
    });
    windowPressWatch(contents);
    contents.setWindowOpenHandler((details) => windowBrowserPopup(contents, details, (url) => windowBrowserTell(contents, { do: 'open', url })));
    contents.on('did-create-window', (popup) => windowBrowserPopupReady(popup, windowBrowserHost(contents), (url) => windowBrowserTell(contents, { do: 'open', url })));
    contents.on('before-input-event', (event, input) => {
      const key = windowBrowserKey(input);

      if (!key) {
        return;
      }

      // Letting go of Ctrl ends the space switcher; the page may see it too.
      if (key.type === 'keydown') {
        event.preventDefault();
      }

      windowBrowserTell(contents, { do: 'key', ...key });
    });
  });

  return windowBrowserTell;
}

// A removed space takes its logins, its saved site answers and its files with it.
export async function windowBrowserForget(partition: string): Promise<void> {
  const space = session.fromPartition(partition);

  windowPermissionForget(partition);
  await space.clearStorageData();
  await space.clearCache();
}
