import { clipboard, Menu } from 'electron';
import { windowCdpTab } from './window-cdp';
import type { BrowserDoMessage, BrowserMenuItem } from '@miolo/contracts';
import type { BrowserWindow, MenuItemConstructorOptions } from 'electron';

// macOS says a menu closed just before it says which item was pressed.
const WINDOW_MENU_CLOSED_MS = 80;

function windowMenuItems(items: BrowserMenuItem[], press: (action: string) => void): MenuItemConstructorOptions[] {
  return items.map((item) => {
    if ('separator' in item) {
      return { type: 'separator' };
    }

    if ('submenu' in item) {
      return { label: item.label, submenu: windowMenuItems(item.submenu, press) };
    }

    return { label: item.label, click: () => press(item.action) };
  });
}

// A space browser's right-click menu, drawn by the system, and the two copies a page cannot make while the browser has
// the keyboard. The menu answers with the pressed item's action, or null when it closed with none.
export async function windowBrowserDo(windowMain: BrowserWindow, request: BrowserDoMessage['browserDo']): Promise<string | null> {
  if (request.do === 'copyText') {
    await clipboard.writeText(request.text);

    return null;
  }

  if (request.do === 'copyImage') {
    windowCdpTab(request.webviewId)?.copyImageAt(request.x, request.y);

    return null;
  }

  return new Promise((resolve) => {
    Menu.buildFromTemplate(windowMenuItems(request.items, resolve)).popup({
      window: windowMain,
      callback: () => setTimeout(() => resolve(null), WINDOW_MENU_CLOSED_MS),
    });
  });
}
