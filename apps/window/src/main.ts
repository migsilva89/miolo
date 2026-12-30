import { app, dialog, session } from 'electron';
import { windowAppPrepare, windowQuitState } from './window-app';
import { windowBrowserForget, windowBrowserWatch } from './window-browser';
import { windowBrowserDo } from './window-browser-do';
import { windowCdpRun } from './window-cdp';
import { windowDockSend, windowDockStart } from './window-dock';
import { windowLoginAsked, windowLoginGuard } from './window-login';
import { windowMainStart } from './window-main';
import { windowMenuSet } from './window-menu';
import { windowNoticeShow } from './window-notice';
import { windowPageAnswer, windowPageHtml, windowPageIsService, windowPageLoad } from './window-page';
import { windowPastClean } from './window-past';
import { windowPermissionOwn } from './window-permission';
import { windowQuickNoteStart } from './window-quick-note';
import { windowDataWrite, windowServiceRestarted, windowServiceStop, windowServiceUrl } from './window-service';
import { windowTrayStart } from './window-tray';
import { windowUpdateApply, windowUpdateAsked, windowUpdateWatch } from './window-update';
import { WINDOW_LOADING_HTML, windowStartingFailed } from './window.constants';
import type { DockMessage, windowMessage } from '@miolo/contracts';

// Quit stops the service too: bots and routines stop with Miolo, as a person expects of Quit. The quit request waits
// for the service to go, then quits for real; an update has already stopped it, so its quit goes straight through.
function windowQuit(): void {
  if (windowQuitState.isStarted) {
    return;
  }

  windowQuitState.isStarted = true;
  console.log('[window] Quitting: the service stops first');
  void windowServiceStop()
    .catch((error: unknown) => console.error('[window] The service did not stop:', error))
    .finally(() => {
      windowQuitState.isReady = true;
      app.quit();
    });
}

interface WindowOthers {
  dock: ReturnType<typeof windowDockStart> | null;
  quickNote: ReturnType<typeof windowQuickNoteStart> | null;
}

async function windowStart(): Promise<void> {
  await app.whenReady();

  windowMenuSet();
  windowPermissionOwn(session.defaultSession, windowPageIsService);

  const main = await windowMainStart();
  const { window } = main;

  const windowTabTell = windowBrowserWatch(window);

  windowPageHtml(window, WINDOW_LOADING_HTML);

  // The dock and the quick note start with the service's address and keep running while the main window is hidden.
  const others: WindowOthers = { dock: null, quickNote: null };

  const windowOpen = (reason: string, instanceId?: string, botId?: string) => {
    main.show(reason);

    if (instanceId) {
      windowDockSend(window, {
        do: 'open',
        instanceId,
        botId,
      });
    }
  };

  const windowDockAsked = (message: DockMessage['dock']) => {
    if (message.do === 'open') {
      windowOpen('the dock asked for it', message.instanceId, message.botId);
    }

    if (message.do === 'hide') {
      others.dock?.current()?.hide();
      main.back('the dock was hidden');
    }

    if (message.do === 'quit') {
      windowQuit();
    }
  };

  windowPageAnswer(async (message: ReturnType<typeof windowMessage.parse>) => {
    if ('browserCdp' in message) {
      await windowLoginGuard(message.browserCdp.webviewId);

      return windowCdpRun(message.browserCdp);
    }

    if ('login' in message) {
      return windowLoginAsked(message.login, windowTabTell);
    }

    if ('browserDo' in message) {
      return windowBrowserDo(window, message.browserDo);
    }

    if ('browserClear' in message) {
      await windowBrowserForget(message.browserClear);
    } else if ('dock' in message) {
      others.dock?.hear(message.dock);
    } else if ('quickNote' in message) {
      others.quickNote?.hear(message.quickNote);
    } else if ('notice' in message) {
      windowNoticeShow(message.notice, () => windowOpen('a notice was clicked', message.notice.open?.instanceId, message.notice.open?.botId));
    } else if ('folderAsk' in message) {
      const { filePaths } = await dialog.showOpenDialog(window, { properties: ['openDirectory', 'createDirectory'] });

      return filePaths[0] ?? null;
    } else if ('serviceRestart' in message) {
      // After opening a copy the service starts again on the restored folder, with a new token.
      const url = await windowServiceRestarted();

      windowPageLoad(window, url);
      others.dock?.reload(url);
      others.quickNote?.reload(url);
    } else if ('updateAsk' in message) {
      windowUpdateAsked(window.webContents);
    } else {
      await windowUpdateApply();
    }

    return null;
  });

  // The app's icon always brings the main window back, even while the dock window is on screen.
  app.on('activate', () => main.show('the app icon was clicked'));
  app.on('second-instance', () => main.show('Miolo was opened again'));
  windowTrayStart({ open: () => main.show('the tray icon was clicked'), quit: windowQuit });
  void windowDataWrite([app.getPath('userData')]).catch(() => undefined);

  try {
    const url = await windowServiceUrl();

    windowPageLoad(window, url);
    windowUpdateWatch(window.webContents);
    others.dock = windowDockStart(url, windowDockAsked, main.back, main.forward);
    others.quickNote = windowQuickNoteStart(url);
    void windowPastClean().catch((error: unknown) => console.error('[window] The older Miolo was not cleaned up:', error));
  } catch (error) {
    windowPageHtml(window, windowStartingFailed(error instanceof Error ? error.message : String(error)));
  }
}

app.on('before-quit', (event) => {
  if (windowQuitState.isReady) {
    return;
  }

  event.preventDefault();
  windowQuit();
});

windowAppPrepare();

// A second launch shows the window that is already open and goes no further.
if (app.requestSingleInstanceLock()) {
  void windowStart().catch((error: unknown) => {
    console.error('[window] Miolo could not open:', error);
    dialog.showErrorBox('Miolo could not open', error instanceof Error ? error.message : String(error));
    windowQuitState.isReady = true;
    app.quit();
  });
} else {
  windowQuitState.isReady = true;
  app.quit();
}
