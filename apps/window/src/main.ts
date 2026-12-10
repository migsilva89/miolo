import './window-gpu';
import { BACKUP_FOLDER_EVENT, backupFolderAnswer, backupFolderAsk, backupServiceRestart, browserCdpMessage, browserClearMessage, browserClosingMessage, browserDoMessage, dockMessage, noteQuickMessage, systemNoticeMessage, updateApplyMessage, updateAskMessage } from '@miolo/contracts';
import Electrobun, { ApplicationMenu, BrowserWindow, Screen, Utils } from 'electrobun/main';
import { z } from 'zod';
import { windowBrowserClosing, windowBrowserForget, windowBrowserGuard } from './window-browser';
import { windowBrowserDo, windowBrowserMenuWatch } from './window-browser-do';
import { windowCdpAnswer, windowCdpRun } from './window-cdp';
import { windowClonesClear } from './window-clones';
import { windowDockSend, windowDockStart } from './window-dock';
import { WINDOW_FRAME_SAVE_MS, windowFileMerge, windowFrameFits, windowFrameSaved } from './window-frame';
import { windowMouseFirstClick } from './window-mouse';
import { windowPopupWatch } from './window-popup';
import { windowQuickNoteStart } from './window-quick-note';
import { windowDataWrite, windowServiceRestarted, windowServiceState, windowServiceStop, windowServiceUrl } from './window-service';
import { windowSingleOther, windowSingleWatch } from './window-single';
import { windowTaskbarPin } from './window-taskbar';
import { windowTrayStart } from './window-tray';
import { windowUpdateApply, windowUpdateAsked, windowUpdateWatch } from './window-update';
import { WINDOW_LOADING_HTML, WINDOW_STARTING_WAIT_MS, windowStartingFailed } from './window.constants';
import type { DockMessage } from '@miolo/contracts';
import type { ElectrobunEvent } from 'electrobun/main';

if (process.platform === 'darwin') {
  ApplicationMenu.setApplicationMenu([
    {
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'showAll' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { role: 'toggleFullScreen' },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
  ]);
}

const WINDOW_SHARE = 1;

function windowFrame(saved: Awaited<ReturnType<typeof windowFrameSaved>>) {
  const areas = Screen.getAllDisplays().map((display) => display.workArea);

  if (saved && windowFrameFits(saved, areas)) {
    return saved;
  }

  const { workArea } = Screen.getPrimaryDisplay();

  if (workArea.width === 0 || workArea.height === 0) {
    return { width: 1100, height: 720, x: 120, y: 100 };
  }

  const width = Math.round(workArea.width * WINDOW_SHARE);
  const height = Math.round(workArea.height * WINDOW_SHARE);

  return {
    width,
    height,
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
  };
}

// A second launch on Windows shows the running window and goes no further (window-single.ts).
if (await windowSingleOther()) {
  console.log('[window] Miolo is already open: showing that window');
  Utils.quit();
  await new Promise<never>(() => {
    // Never settles: the quit ends this process before the window below is made.
  });
}

const windowSaved = await windowFrameSaved();

windowMouseFirstClick();

// The window opens at once on a starting page; the service's page replaces it as soon as the service answers.
const windowMain = new BrowserWindow({
  title: 'Miolo',
  html: WINDOW_LOADING_HTML,
  frame: windowFrame(windowSaved),
  titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
});

void windowTaskbarPin().catch(() => console.log('[window] Taskbar relaunch failed'));
void windowClonesClear().catch(() => console.log('[window] Leftover Chromium clones could not be removed'));

// The page asks for a removed space's browser logins to be cleared.
const windowBrowserClear = z.object({ data: z.object({ detail: browserClearMessage }) });

// The page is about to remove a space browser's view; on macOS the close request CEF sends with it is refused (window-browser.ts).
const windowBrowserClose = z.object({ data: z.object({ detail: browserClosingMessage }) });

// A space browser's right-click menu, clipboard or image request (window-browser-do.ts).
const windowBrowserDoAsk = z.object({ data: z.object({ detail: browserDoMessage }) });

// A bot's click, typing or key press in a space browser, sent as real input (window-cdp.ts).
const windowBrowserCdp = z.object({ data: z.object({ detail: browserCdpMessage }) });

// A bot that needs the owner, or finished, while the window is in the background shows a system notice; the page decides on sound.
const windowNotice = z.object({ data: z.object({ detail: systemNoticeMessage }) });

// What a clicked notice opens, as the page sent it with the notice.
const windowNoticeOpen = systemNoticeMessage.shape.notice.shape.open.unwrap();

// The page asks whether an update is ready, and asks to restart into it (window-update.ts).
const windowUpdateAsk = z.object({ data: z.object({ detail: updateAskMessage }) });

const windowUpdateRestart = z.object({ data: z.object({ detail: updateApplyMessage }) });

// The page asks for a folder (where copies go); the answer comes back as a page event.
const windowFolderAsk = z.object({ data: z.object({ detail: backupFolderAsk }) });

// After opening a copy the service starts again on the restored folder, with a new port and token.
const windowServiceRestart = z.object({ data: z.object({ detail: backupServiceRestart }) });

// The page passes on the dock's settings from the service, so the dock can be shown even while it has no page.
const windowDockSettings = z.object({ data: z.object({ detail: dockMessage }) });

// The page passes on the quick note's settings, so its shortcut works with the main window hidden.
const windowQuickNoteSettings = z.object({ data: z.object({ detail: noteQuickMessage }) });

windowBrowserMenuWatch();

Electrobun.events.on(`host-message-${windowMain.webview.id}`, (event: unknown) => {
  const notice = windowNotice.safeParse(event).data?.data.detail.notice;

  if (notice) {
    Utils.showNotification({
      title: notice.title,
      body: notice.body,
      silent: notice.silent,
      data: notice.open ?? null,
    });
  }

  const partition = windowBrowserClear.safeParse(event).data?.data.detail.browserClear;

  if (partition) {
    windowBrowserForget(partition);
  }

  const browserDo = windowBrowserDoAsk.safeParse(event).data?.data.detail.browserDo;

  if (browserDo) {
    windowBrowserDo(windowMain.webview, browserDo);
  }

  const cdp = windowBrowserCdp.safeParse(event).data?.data.detail;

  if (cdp) {
    void windowCdpRun(cdp, windowMain.webview.id).then((answer) => windowCdpAnswer(windowMain.webview, answer));
  }

  if (windowBrowserClose.safeParse(event).success) {
    windowBrowserClosing();
  }

  if (windowUpdateAsk.safeParse(event).success) {
    windowUpdateAsked(windowMain.webview);
  }

  const folderAsk = windowFolderAsk.safeParse(event).data?.data.detail.folderAsk;

  if (folderAsk) {
    void Utils.openFileDialog({
      canChooseFiles: false,
      canChooseDirectory: true,
      allowsMultipleSelection: false,
    }).then((paths) => {
      const detail = JSON.stringify(backupFolderAnswer.parse({ id: folderAsk.id, path: paths.find((path) => path.length > 0) ?? null }));

      windowMain.webview.executeJavascript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(BACKUP_FOLDER_EVENT)}, { detail: ${detail} }))`);
    });
  }

  if (windowServiceRestart.safeParse(event).success) {
    void windowServiceRestarted().then((url) => {
      windowMain.webview.loadURL(url);
      windowDock.current?.reload(url);
      windowQuickNote.current?.reload(url);
    }, (error: unknown) => console.error('The service did not come back:', error));
  }

  const dock = windowDockSettings.safeParse(event).data?.data.detail.dock;

  if (dock?.do === 'settings') {
    windowDock.current?.apply(dock.settings);
  }

  const quickNote = windowQuickNoteSettings.safeParse(event).data?.data.detail.quickNote;

  if (quickNote?.do === 'settings') {
    windowQuickNote.current?.apply(quickNote.settings);
  }

  if (windowUpdateRestart.safeParse(event).success) {
    void windowUpdateApply().catch((error: unknown) => console.error('Update failed:', error));
  }
});

let windowFrameTimer: ReturnType<typeof setTimeout> | undefined;

const windowFrameSchedule = () => {
  clearTimeout(windowFrameTimer);
  windowFrameTimer = setTimeout(() => {
    void windowFileMerge({ frame: windowMain.getFrame() }).catch(() => undefined);
  }, WINDOW_FRAME_SAVE_MS);
};

windowPopupWatch(windowMain.webview);
windowMain.on('resize', windowFrameSchedule);
windowMain.on('move', windowFrameSchedule);

windowBrowserGuard(windowMain);

// The dock (window-dock.ts) and the quick note keep running while the main window is hidden.
const windowDock: { current: ReturnType<typeof windowDockStart> | null } = { current: null };

// The quick note (window-quick-note.ts) starts with the service's address; the main page passes on its settings.
const windowQuickNote: { current: ReturnType<typeof windowQuickNoteStart> | null } = { current: null };

// Closing the main window only hides it: the tray icon, the dock's brain or the app's icon brings it back, and Quit
// (the tray, the dock's menu, Cmd+Q) is the one way out. Every close request, and every time it comes back, leaves
// one line in the log: the 0.1.38 smoke test once found it hidden at start and nothing said why (2026-12-02).
windowMain.on('will-close', (event: unknown) => {
  // SAFETY: Electrobun hands every window event handler its ElectrobunEvent; a `will-close` answered with `allow: false` keeps the window.
  const closing = event as ElectrobunEvent<unknown, { allow: boolean }>;

  if (closing.response?.allow === false) {
    console.log('[window] Main window close request refused: a space browser was closing');

    return;
  }

  console.log('[window] Main window close request: hidden; Quit is in the tray');
  closing.response = { allow: false };
  windowMain.hide();
});

// Quit stops the service too: bots and routines stop with Miolo, as a person expects of Quit. The quit request waits
// for the service to go, then quits for real; an update has already stopped it, so its quit goes straight through.
const windowQuitting = { isStarted: false };

const windowQuit = () => {
  if (windowQuitting.isStarted) {
    return;
  }

  windowQuitting.isStarted = true;
  void windowServiceStop()
    .catch((error: unknown) => console.error('[window] The service did not stop:', error))
    .finally(() => {
      windowServiceState.isStopped = true;
      Utils.quit();
    });
};

Electrobun.events.on('before-quit', (event: unknown) => {
  if (windowServiceState.isStopped) {
    return;
  }

  // SAFETY: Electrobun hands every app event handler its ElectrobunEvent; a `before-quit` answered with `allow: false` stops the quit.
  (event as ElectrobunEvent<unknown, { allow: boolean }>).response = { allow: false };
  console.log('[window] Quitting: the service stops first');
  windowQuit();
});

const windowMainShow = (reason: string) => {
  if (!windowMain.isVisible() || windowMain.isMinimized()) {
    console.log(`[window] Main window shown again: ${reason}`);
  }

  if (windowMain.isMinimized()) {
    windowMain.unminimize();
  }

  windowMain.show();
};

// The app's icon always brings the main window back, even while the dock window is on screen.
Electrobun.events.on('reopen', () => windowMainShow('the app icon was clicked'));

// Miolo never leaves the screen empty: when the dock goes (its menu, its shortcut, or turned off, even from the phone)
// while the main window is closed, the main window comes back.
const windowMainBack = (reason: string) => {
  if (!windowMain.isVisible()) {
    windowMainShow(reason);
  }
};

// When the main window is minimised, hidden or closed, the system hands focus to the app's next window, the dock, and
// that looked like the owner bringing Miolo forward: minimise and close both brought the window straight back
// (2026-12-02). Focus reaching the dock just after the main window lost it is that handover, not the owner.
const WINDOW_HANDOVER_MS = 600;

const windowMainLeft = { at: 0 };

windowMain.on('blur', () => {
  windowMainLeft.at = Date.now();
});

const windowMainForward = (reason: string) => {
  if (Date.now() - windowMainLeft.at < WINDOW_HANDOVER_MS) {
    return;
  }

  windowMainBack(reason);
};

const windowDockMessage = (message: DockMessage['dock']) => {
  if (message.do === 'open') {
    windowMainShow('the dock asked for it');

    if (message.instanceId) {
      windowDockSend(windowMain, {
        do: 'open',
        instanceId: message.instanceId,
        botId: message.botId,
      });
    }
  }

  if (message.do === 'hide') {
    windowDock.current?.current()?.hide();
    windowMainBack('the dock was hidden');
  }

  if (message.do === 'quit') {
    windowQuit();
  }
};

windowMain.activate();
windowTrayStart({ open: () => windowMainShow('the tray icon was clicked'), quit: windowQuit });
windowSingleWatch(() => windowMainShow('Miolo was opened again'));

// macOS: a click on a bot's notice brings Miolo forward with that bot's chat open. Windows tells the app nothing of a
// click (Electrobun 2.0.8 reports clicks on macOS only).
Utils.onNotificationClick((clicked) => {
  const open = windowNoticeOpen.safeParse(clicked.data).data;

  windowDockMessage({
    do: 'open',
    instanceId: open?.instanceId,
    botId: open?.botId,
  });
});
void windowDataWrite([Utils.paths.userData, Utils.paths.userCache]).catch(() => undefined);

const windowStarted = new Promise<void>((resolve) => {
  windowMain.webview.on('dom-ready', () => resolve());
  setTimeout(resolve, WINDOW_STARTING_WAIT_MS);
});

void windowServiceUrl().then(
  async (url) => {
    await windowStarted;
    windowMain.webview.loadURL(url);
    windowUpdateWatch(windowMain.webview);

    windowDock.current = windowDockStart(url, windowDockMessage, windowMainBack, windowMainForward);
    windowQuickNote.current = windowQuickNoteStart(url);
  },
  async (error: unknown) => {
    await windowStarted;
    windowMain.webview.loadHTML(windowStartingFailed(error instanceof Error ? error.message : String(error)));
  },
);
