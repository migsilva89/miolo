import { windowCdpIsActing } from './window-cdp';
import { windowPressTake, windowPressWatch } from './window-press';
import type * as ElectronTypes from 'electron';

const WINDOW_POPUP_SIZE = { width: 520, height: 680 };

// A sign-in ("Continue with Google"), a payment and a form sent to a new window need a real window that keeps its link
// to the page that opened it, or the answer never gets back. Everything else, a plain "open in a new tab" link, makes a
// tab. A blank window is one the page fills afterwards. A page opens nothing by itself, only after a click or a key in
// it; what a bot opens is always a tab, the only thing its tools see.
export function windowBrowserPopup(
  contents: ElectronTypes.WebContents,
  { url, disposition, postBody }: ElectronTypes.HandlerDetails,
  openTab: (url: string) => void,
): ElectronTypes.WindowOpenHandlerResponse {
  const isBlank = url === '' || url === 'about:blank';
  const isBot = windowCdpIsActing(contents);

  if ((!isBlank && !/^https?:/iu.test(url)) || (isBot && isBlank) || (!windowPressTake(contents) && !isBot)) {
    return { action: 'deny' };
  }

  if (isBot || (disposition !== 'new-window' && !postBody && !isBlank)) {
    openTab(url);

    return { action: 'deny' };
  }

  return {
    action: 'allow',
    overrideBrowserWindowOptions: {
      ...WINDOW_POPUP_SIZE,
      autoHideMenuBar: true,
      fullscreenable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    },
  };
}

export function windowBrowserHost(contents: ElectronTypes.WebContents): string {
  const address = contents.getURL();

  return URL.canParse(address) ? new URL(address).host : '';
}

// The window has no address bar, so its title starts with the site it is on: a person must be able to see where they
// type a password. A blank window has no site; the page that opened it writes what it shows, so that one is named.
export function windowBrowserPopupReady(popup: ElectronTypes.BrowserWindow, opener: string, openTab: (url: string) => void): void {
  const { webContents } = popup;
  const windowPopupHost = () => windowBrowserHost(webContents) || opener;

  const windowPopupTitle = () => {
    popup.setTitle([windowPopupHost(), webContents.getTitle()].filter((part) => part !== '').join(' · '));
  };

  windowPopupTitle();
  windowPressWatch(webContents);

  popup.on('page-title-updated', (event) => {
    event.preventDefault();
    windowPopupTitle();
  });
  webContents.on('did-navigate', windowPopupTitle);
  webContents.setWindowOpenHandler((details) => windowBrowserPopup(webContents, details, openTab));
  webContents.on('did-create-window', (next) => windowBrowserPopupReady(next, windowPopupHost(), openTab));
}
