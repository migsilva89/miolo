import { DOCK_EVENT, DOCK_PATH, DOCK_SHORTCUT, dockMessage } from '@miolo/contracts';
import Electrobun, { BrowserWindow, GlobalShortcut, Screen } from 'electrobun/main';
import { z } from 'zod';
import { windowMouseIgnore } from './window-mouse';
import { windowTaskbarHide } from './window-taskbar';
import type * as ContractsTypes from '@miolo/contracts';
import type { ElectrobunEvent } from 'electrobun/main';

// The dock window runs the whole length of its edge, inside the work area, and is this deep: room for the dock at its
// largest, its magnified faces and a mini chat beside them. The page shrinks the dock only when even the whole edge is
// too short (2026-12-02: a fixed 460×520 window cut a Large dock at both ends). Its empty parts let clicks through.
const WINDOW_DOCK_ACROSS = 560;

// How often the pointer is read while the dock is on screen: sixty times a second, so it adds at most a frame.
const WINDOW_DOCK_POINTER_MS = 16;

const windowDockHostMessage = z.object({ data: z.object({ detail: dockMessage }) });

// Docks the window itself is closing; any other close request (Cmd+W while the dock has focus) is refused.
const windowDockClosing = new WeakSet<BrowserWindow>();

interface WindowDockFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WindowDockState {
  dock: BrowserWindow | null;
  isHiding: boolean;
  isCatching: boolean;
  edge: ContractsTypes.DockEdge;
  url: string;
  frame: WindowDockFrame | null;
  band: WindowDockFrame | null;
  shortcut: string | null;
  tried: string | null;
  wasInside: boolean;
  sent: string;
  timer: ReturnType<typeof setInterval> | null;
}

function windowDockHas(frame: WindowDockFrame, x: number, y: number) {
  return x >= frame.x && x < frame.x + frame.width && y >= frame.y && y < frame.y + frame.height;
}

function windowDockDisplay(settings: ContractsTypes.DockSettings) {
  const { x, y } = Screen.getCursorScreenPoint();
  const atPointer = Screen.getAllDisplays().find(({ bounds }) => windowDockHas(bounds, x, y));

  return (settings.screen === 'pointer' ? atPointer : undefined) ?? Screen.getPrimaryDisplay();
}

// A dock on the top edge sits under the menu bar, so the screen's edge, where the pointer stops, is in the menu bar and
// outside the dock window. The menu bar above the dock counts as the dock's edge (2026-12-02: the Top dock never opened).
function windowDockBand(settings: ContractsTypes.DockSettings, frame: WindowDockFrame): WindowDockFrame | null {
  const { bounds } = windowDockDisplay(settings);

  return settings.edge === 'top' && frame.y > bounds.y ? { x: frame.x, y: bounds.y, width: frame.width, height: frame.y - bounds.y } : null;
}

function windowDockFrame(settings: ContractsTypes.DockSettings): WindowDockFrame {
  const { workArea } = windowDockDisplay(settings);
  const wide = Math.min(WINDOW_DOCK_ACROSS, workArea.width);
  const high = Math.min(WINDOW_DOCK_ACROSS, workArea.height);

  const places = {
    left: { x: workArea.x, y: workArea.y, width: wide, height: workArea.height },
    right: { x: workArea.x + workArea.width - wide, y: workArea.y, width: wide, height: workArea.height },
    top: { x: workArea.x, y: workArea.y, width: workArea.width, height: high },
    bottom: { x: workArea.x, y: workArea.y + workArea.height - high, width: workArea.width, height: high },
  };

  return places[settings.edge];
}

function windowDockUrl(serviceUrl: string): string {
  return `${serviceUrl}&next=${encodeURIComponent(DOCK_PATH)}`;
}

export function windowDockSend(window: BrowserWindow, event: ContractsTypes.DockEvent) {
  window.webview.executeJavascript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(DOCK_EVENT)}, { detail: ${JSON.stringify(event)} }))`);
}

// A transparent window above every other app and on every Space, shown without taking focus from the app in use.
function windowDockCreate(frame: WindowDockFrame, serviceUrl: string, onMessage: (message: ContractsTypes.DockMessage['dock']) => void, onReady: () => void): BrowserWindow {
  const dock = new BrowserWindow({
    title: 'Miolo dock',
    url: windowDockUrl(serviceUrl),
    frame,
    titleBarStyle: 'hidden',
    styleMask: { Resizable: false, Miniaturizable: false },
    transparent: true,
    hidden: true,
    activate: false,
  });

  dock.setAlwaysOnTop(true);
  dock.setVisibleOnAllWorkspaces(true);
  windowTaskbarHide(dock);
  windowMouseIgnore(dock, true);
  dock.on('will-close', (event: unknown) => {
    if (!windowDockClosing.has(dock)) {
      // SAFETY: Electrobun hands every window event handler its ElectrobunEvent; a `will-close` answered with `allow: false` keeps the window.
      (event as ElectrobunEvent<unknown, { allow: boolean }>).response = { allow: false };
    }
  });

  const shown = { isFirst: true };

  // Shown once its page is drawn, so it never flashes empty; later loads (the service starting again) keep it as it is.
  dock.webview.on('dom-ready', () => {
    onReady();

    if (!shown.isFirst) {
      return;
    }

    shown.isFirst = false;
    dock.showInactive();
  });

  Electrobun.events.on(`host-message-${dock.webview.id}`, (event: unknown) => {
    const message = windowDockHostMessage.safeParse(event).data?.data.detail.dock;

    if (message) {
      onMessage(message);
    }
  });

  return dock;
}

// The dock follows its settings, which the pages pass on from the service (the main page and the dock page both read
// them every few seconds; only the service touches files): it comes and goes with "Show the dock", moves with the screen
// and the edge, and answers its shortcut. While it is on screen the window reads the pointer and hands it to the page,
// because the page cannot see the pointer over its own transparent parts, where clicks go to the app behind. `onMain`
// brings the main window back if it is hidden: when the dock leaves the screen, and when the dock window is brought
// forward from outside it (the taskbar on Windows, the app switcher on macOS), which means the owner wants Miolo;
// `onForward` tells that apart from the system handing the dock focus as the main window leaves (main.ts).
export function windowDockStart(
  firstUrl: string,
  onMessage: (message: ContractsTypes.DockMessage['dock']) => void,
  onMain: (reason: string) => void,
  onForward: (reason: string) => void,
) {
  const state: WindowDockState = {
    dock: null,
    isHiding: false,
    isCatching: false,
    edge: 'right',
    url: firstUrl,
    frame: null,
    band: null,
    shortcut: null,
    tried: null,
    wasInside: false,
    sent: '',
    timer: null,
  };

  // The page says when the pointer is over what the dock draws; only then does the dock window take the mouse.
  const windowDockHear = (message: ContractsTypes.DockMessage['dock']) => {
    if (message.do === 'settings') {
      windowDockApply(message.settings);

      return;
    }

    if (message.do !== 'catch') {
      onMessage(message);

      return;
    }

    state.isCatching = message.on;

    if (state.dock) {
      windowMouseIgnore(state.dock, !message.on);
    }
  };

  // The page lays the dock out for the edge the window really sits on, so the two never disagree while a move waits.
  const windowDockPlaced = () => {
    if (state.dock) {
      windowDockSend(state.dock, { do: 'placed', edge: state.edge });
    }
  };

  const windowDockShortcut = () => {
    const { dock } = state;

    if (!dock) {
      return;
    }

    // Hidden from its menu, the shortcut shows it; on screen, it hides it. With "Hide while idle", the page opens
    // the strip into the dock, or closes it.
    if (!dock.isVisible()) {
      dock.showInactive();
    } else if (!state.isHiding) {
      dock.hide();
      onMain('the dock was hidden by its shortcut');

      return;
    }

    if (state.isHiding) {
      windowDockSend(dock, { do: 'shortcut' });
    }
  };

  const windowDockKeys = (settings: ContractsTypes.DockSettings) => {
    const fallback = process.platform === 'darwin' ? DOCK_SHORTCUT.mac : DOCK_SHORTCUT.other;
    const wanted = settings.on ? settings.shortcut ?? fallback : null;

    // Each value is tried once: one the system refuses is not tried again until the setting changes.
    if (wanted === state.tried) {
      return;
    }

    state.tried = wanted;

    if (state.shortcut) {
      GlobalShortcut.unregister(state.shortcut);
    }

    state.shortcut = wanted !== null && GlobalShortcut.register(wanted, windowDockShortcut) ? wanted : null;

    if (wanted !== null && state.shortcut === null) {
      console.error(`The dock's shortcut ${wanted} could not be registered`);
    }
  };

  // The pointer is read only while a dock window exists, so a dock turned off costs nothing.
  const windowDockWatch = (isOn: boolean) => {
    if (state.timer) {
      clearInterval(state.timer);
    }

    state.timer = isOn ? setInterval(windowDockPointer, WINDOW_DOCK_POINTER_MS) : null;
    state.sent = '';
  };

  const windowDockOpen = (settings: ContractsTypes.DockSettings, frame: WindowDockFrame) => {
    state.dock = windowDockCreate(frame, state.url, windowDockHear, windowDockPlaced);
    // A click on the dock gives it focus with the pointer on it; focus with the pointer elsewhere came from outside.
    state.dock.on('focus', () => {
      if (!state.isCatching) {
        onForward('the app was brought forward');
      }
    });
    state.frame = frame;
    state.edge = settings.edge;
    state.band = windowDockBand(settings, frame);
    state.sent = '';
    state.wasInside = false;
    windowDockWatch(true);
  };

  const windowDockApply = (settings: ContractsTypes.DockSettings) => {
    windowDockKeys(settings);
    state.isHiding = settings.hide;

    if (!settings.on && state.dock) {
      windowDockClosing.add(state.dock);
      state.dock.hide();
      state.dock.close();
      onMain('the dock was turned off');
    }

    if (!settings.on) {
      windowDockWatch(false);
      state.dock = null;
      state.frame = null;
      state.band = null;

      return;
    }

    const frame = windowDockFrame(settings);

    if (!state.dock || !state.frame) {
      windowDockOpen(settings, frame);

      return;
    }

    // Never moved from under the pointer while it is on the dock itself; its empty, transparent rest does not count
    // (2026-12-02: a click on Settings under the old window kept a new position waiting, half applied).
    const isMoved = state.frame.x !== frame.x || state.frame.y !== frame.y || state.frame.width !== frame.width || state.frame.height !== frame.height;

    // Windows: a dock window moved with setFrame stopped taking the mouse, so a dock moved to the top or the bottom
    // let every click through to the app behind; one created in place works (proven 2026-12-03). It is made again.
    if (isMoved && !state.isCatching && process.platform === 'win32') {
      windowDockClosing.add(state.dock);
      state.dock.hide();
      state.dock.close();
      windowDockOpen(settings, frame);

      return;
    }

    if (isMoved && !state.isCatching) {
      state.dock.setFrame(frame.x, frame.y, frame.width, frame.height);
      state.frame = frame;
      state.band = windowDockBand(settings, frame);
      state.edge = settings.edge;
      windowDockPlaced();
    }
  };

  const windowDockPointer = () => {
    const { dock, frame } = state;

    if (!dock || !frame || !dock.isVisible()) {
      state.sent = '';

      return;
    }

    const { x, y } = Screen.getCursorScreenPoint();
    const isInside = windowDockHas(frame, x, y) || (state.band !== null && windowDockHas(state.band, x, y));
    const pointer = { do: 'pointer', x: x - frame.x, y: Math.max(0, y - frame.y), width: frame.width, height: frame.height, isInside } as const;
    const sent = JSON.stringify(pointer);

    // A pointer standing still is not sent again: the window spans the whole edge, where it often rests.
    if ((isInside || state.wasInside) && sent !== state.sent) {
      windowDockSend(dock, pointer);
      state.sent = sent;
    }

    state.wasInside = isInside;
  };

  Electrobun.events.on('before-quit', () => windowDockWatch(false));

  return {
    current: () => state.dock,
    apply: windowDockApply,
    reload: (url: string) => {
      state.url = url;
      state.dock?.webview.loadURL(windowDockUrl(url));
    },
  };
}
