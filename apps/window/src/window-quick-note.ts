import { NOTE_QUICK_EVENT, NOTE_QUICK_PATH, NOTE_QUICK_SHORTCUT, noteQuickMessage } from '@miolo/contracts';
import Electrobun, { BrowserWindow, GlobalShortcut, Screen } from 'electrobun/main';
import { z } from 'zod';
import { windowTaskbarHide } from './window-taskbar';
import type * as ContractsTypes from '@miolo/contracts';
import type { ElectrobunEvent } from 'electrobun/main';

// The bar is drawn at the top of a transparent window this size, room for a few lines of text and its shadow.
const WINDOW_QUICK_WIDTH = 680;

const WINDOW_QUICK_HEIGHT = 220;

// How far down the screen the bar sits, as a share of the work area's height (Spotlight sits about here).
const WINDOW_QUICK_FROM_TOP = 0.22;

const windowQuickHostMessage = z.object({ data: z.object({ detail: noteQuickMessage }) });

interface WindowQuickState {
  window: BrowserWindow | null;
  isReady: boolean;
  isWanted: boolean;
  url: string;
  shortcut: string | null;
  tried: string | null;
}

function windowQuickUrl(serviceUrl: string): string {
  return `${serviceUrl}&next=${encodeURIComponent(NOTE_QUICK_PATH)}`;
}

// Near the top of the screen the pointer is on, centred, so it opens where the owner is looking.
function windowQuickFrame() {
  const { x, y } = Screen.getCursorScreenPoint();
  const under = Screen.getAllDisplays().find(({ bounds }) => x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height);
  const { workArea } = under ?? Screen.getPrimaryDisplay();

  return {
    x: workArea.x + Math.round((workArea.width - WINDOW_QUICK_WIDTH) / 2),
    y: workArea.y + Math.round(workArea.height * WINDOW_QUICK_FROM_TOP),
    width: WINDOW_QUICK_WIDTH,
    height: WINDOW_QUICK_HEIGHT,
  };
}

// The quick note: a global shortcut opens a small glass bar above every app, Enter saves a note, and Esc or a click
// elsewhere closes it. Its window is made on the first press and only hidden afterwards, so later presses open at once.
// It lives while the window program runs, also with the main window hidden; the main page passes on its settings.
export function windowQuickNoteStart(firstUrl: string) {
  const state: WindowQuickState = {
    window: null,
    isReady: false,
    isWanted: false,
    url: firstUrl,
    shortcut: null,
    tried: null,
  };

  const windowQuickShow = (quick: BrowserWindow) => {
    const frame = windowQuickFrame();

    quick.setFrame(frame.x, frame.y, frame.width, frame.height);
    quick.show();
    quick.webview.executeJavascript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(NOTE_QUICK_EVENT)}, { detail: { do: 'shown' } }))`);
  };

  const windowQuickCreate = () => {
    const quick = new BrowserWindow({
      title: 'Miolo quick note',
      url: windowQuickUrl(state.url),
      frame: windowQuickFrame(),
      titleBarStyle: 'hidden',
      styleMask: { Resizable: false, Miniaturizable: false },
      transparent: true,
      hidden: true,
      activate: false,
    });

    quick.setAlwaysOnTop(true);
    quick.setVisibleOnAllWorkspaces(true);
    windowTaskbarHide(quick);
    quick.on('will-close', (event: unknown) => {
      quick.hide();
      // SAFETY: Electrobun hands every window event handler its ElectrobunEvent; a `will-close` answered with `allow: false` keeps the window.
      (event as ElectrobunEvent<unknown, { allow: boolean }>).response = { allow: false };
    });
    quick.on('blur', () => quick.hide());
    // Shown once its page is drawn, and only when a press is waiting for it, so a reload never opens it on its own.
    quick.webview.on('dom-ready', () => {
      state.isReady = true;

      if (state.isWanted) {
        state.isWanted = false;
        windowQuickShow(quick);
      }
    });

    Electrobun.events.on(`host-message-${quick.webview.id}`, (event: unknown) => {
      if (windowQuickHostMessage.safeParse(event).data?.data.detail.quickNote.do === 'close') {
        quick.hide();
      }
    });

    return quick;
  };

  const windowQuickPressed = () => {
    if (!state.window) {
      state.isWanted = true;
      state.window = windowQuickCreate();

      return;
    }

    if (!state.isReady) {
      state.isWanted = true;

      return;
    }

    if (state.window.isVisible()) {
      state.window.hide();

      return;
    }

    windowQuickShow(state.window);
  };

  const windowQuickApply = (settings: ContractsTypes.NoteQuickSettings) => {
    const fallback = process.platform === 'darwin' ? NOTE_QUICK_SHORTCUT.mac : NOTE_QUICK_SHORTCUT.other;
    const wanted = settings.on ? settings.shortcut ?? fallback : null;

    // Each value is tried once, as the dock's shortcut is: one the system refuses waits for the setting to change.
    if (wanted === state.tried) {
      return;
    }

    state.tried = wanted;

    if (state.shortcut) {
      GlobalShortcut.unregister(state.shortcut);
    }

    state.shortcut = wanted !== null && GlobalShortcut.register(wanted, windowQuickPressed) ? wanted : null;

    if (wanted !== null && state.shortcut === null) {
      console.error(`The quick note's shortcut ${wanted} could not be registered`);
    }
  };

  return {
    apply: windowQuickApply,
    reload: (url: string) => {
      state.url = url;
      state.isReady = false;
      state.window?.webview.loadURL(windowQuickUrl(url));
    },
  };
}
