import { screen } from 'electron';
import { windowQuitState } from './window-app';
import { WINDOW_FRAME_SAVE_MS, windowFileMerge, windowFrameFits, windowFrameSaved } from './window-frame';
import { windowPageCreate } from './window-page';
import { WINDOW_BACKGROUND, WINDOW_MIN_SIZE } from './window.constants';
import type { SystemWindowFrame } from '@miolo/contracts';
import type { BrowserWindow } from 'electron';

// When the main window is minimised, hidden or closed, the system hands focus to the app's next window, the dock, and
// that looked like the owner bringing Miolo forward: minimise and close both brought the window straight back
// (2026-12-02). Focus reaching the dock just after the main window lost it is that handover, not the owner.
const WINDOW_HANDOVER_MS = 600;

function windowMainFrame(saved: SystemWindowFrame | null): SystemWindowFrame {
  const areas = screen.getAllDisplays().map((display) => display.workArea);

  return saved && windowFrameFits(saved, areas) ? saved : screen.getPrimaryDisplay().workArea;
}

// macOS keeps the empty full-screen space of a window hidden while it fills the screen, so it leaves that first.
function windowMainHide(window: BrowserWindow): void {
  if (!window.isFullScreen()) {
    window.hide();

    return;
  }

  window.once('leave-full-screen', () => window.hide());
  window.setFullScreen(false);
}

function windowMainFrameKeep(window: BrowserWindow): void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const windowMainFrameSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!window.isDestroyed() && !window.isFullScreen() && !window.isMinimized()) {
        void windowFileMerge({ frame: window.getBounds() }).catch(() => undefined);
      }
    }, WINDOW_FRAME_SAVE_MS);
  };

  window.on('resize', windowMainFrameSoon);
  window.on('move', windowMainFrameSoon);
}

// Closing the main window only hides it: the tray icon, the dock's brain or the app's icon brings it back, and Quit
// (the tray, the dock's menu, Cmd+Q) is the one way out. Every close request, and every time it comes back, leaves
// one line in the log.
export async function windowMainStart() {
  const window = windowPageCreate({
    ...windowMainFrame(await windowFrameSaved()),
    ...WINDOW_MIN_SIZE,
    title: 'Miolo',
    show: false,
    backgroundColor: WINDOW_BACKGROUND,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
  }, true);

  const left = { at: 0 };

  windowMainFrameKeep(window);
  window.once('ready-to-show', () => window.show());
  window.on('blur', () => {
    left.at = Date.now();
  });
  window.on('close', (event) => {
    if (windowQuitState.isReady) {
      return;
    }

    console.log('[window] Main window close request: hidden; Quit is in the tray');
    event.preventDefault();
    windowMainHide(window);
  });

  const show = (reason: string) => {
    if (!window.isVisible() || window.isMinimized()) {
      console.log(`[window] Main window shown again: ${reason}`);
    }

    if (window.isMinimized()) {
      window.restore();
    }

    window.show();
    window.focus();
  };

  // Miolo never leaves the screen empty: when the dock goes (its menu, its shortcut, or turned off, even from the
  // phone) while the main window is closed, the main window comes back.
  const back = (reason: string) => {
    if (!window.isVisible()) {
      show(reason);
    }
  };

  const forward = (reason: string) => {
    if (Date.now() - left.at >= WINDOW_HANDOVER_MS) {
      back(reason);
    }
  };

  return {
    window,
    show,
    back,
    forward,
  };
}
