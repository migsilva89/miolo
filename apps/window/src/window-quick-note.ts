import { NOTE_QUICK_EVENT, NOTE_QUICK_PATH, NOTE_QUICK_SHORTCUT } from '@miolo/contracts';
import { screen } from 'electron';
import { windowQuitState } from './window-app';
import { windowPageCreate, windowPageLoad, windowPageTell } from './window-page';
import { windowShortcutSet } from './window-shortcut';
import type { WindowShortcutState } from './window-shortcut';
import type * as ContractsTypes from '@miolo/contracts';
import type { BrowserWindow } from 'electron';

// The bar is drawn at the top of a transparent window this size, room for a few lines of text and its shadow.
const WINDOW_QUICK_WIDTH = 680;

const WINDOW_QUICK_HEIGHT = 220;

// How far down the screen the bar sits, as a share of the work area's height (Spotlight sits about here).
const WINDOW_QUICK_FROM_TOP = 0.22;

interface WindowQuickState {
  window: BrowserWindow | null;
  isReady: boolean;
  isWanted: boolean;
  url: string;
  keys: WindowShortcutState;
}

function windowQuickUrl(serviceUrl: string): string {
  return `${serviceUrl}&next=${encodeURIComponent(NOTE_QUICK_PATH)}`;
}

// Near the top of the screen the pointer is on, centred, so it opens where the owner is looking.
function windowQuickFrame() {
  const { x, y } = screen.getCursorScreenPoint();
  const under = screen.getAllDisplays().find(({ bounds }) => x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height);
  const { workArea } = under ?? screen.getPrimaryDisplay();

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
    keys: { held: null, tried: null },
  };

  const windowQuickShow = (quick: BrowserWindow) => {
    quick.setBounds(windowQuickFrame());
    quick.show();
    windowPageTell(quick.webContents, NOTE_QUICK_EVENT, { do: 'shown' });
  };

  const windowQuickCreate = () => {
    const quick = windowPageCreate({
      ...windowQuickFrame(),
      title: 'Miolo quick note',
      show: false,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      // macOS: a panel takes the keyboard without bringing the rest of Miolo forward, and gives it back when it hides.
      type: process.platform === 'darwin' ? 'panel' : undefined,
    });

    quick.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
    quick.on('close', (event) => {
      if (windowQuitState.isReady) {
        return;
      }

      event.preventDefault();
      quick.hide();
    });
    quick.on('blur', () => quick.hide());
    // Shown once its page is drawn, and only when a press is waiting for it, so a reload never opens it on its own.
    quick.webContents.on('dom-ready', () => {
      state.isReady = true;

      if (state.isWanted) {
        state.isWanted = false;
        windowQuickShow(quick);
      }
    });

    windowPageLoad(quick, windowQuickUrl(state.url));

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

  const windowQuickHear = (message: ContractsTypes.NoteQuickMessage['quickNote']) => {
    if (message.do === 'close') {
      state.window?.hide();

      return;
    }

    const fallback = process.platform === 'darwin' ? NOTE_QUICK_SHORTCUT.mac : NOTE_QUICK_SHORTCUT.other;

    windowShortcutSet(state.keys, message.settings.on ? message.settings.shortcut ?? fallback : null, windowQuickPressed, 'quick note');
  };

  return {
    hear: windowQuickHear,
    reload: (url: string) => {
      state.url = url;
      state.isReady = false;

      if (state.window) {
        windowPageLoad(state.window, windowQuickUrl(url));
      }
    },
  };
}
