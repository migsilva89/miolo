import type { BrowserWindow, HandlerDetails, WindowOpenHandlerResponse } from 'electron';

const WINDOW_POPUP_SIZE = { width: 520, height: 680 };

// A sign-in ("Continue with Google"), a payment and a form sent to a new window need a real window that keeps its link
// to the page that opened it, or the answer never gets back. Everything else, a plain "open in a new tab" link, makes a
// tab. A blank window is one the page fills afterwards.
export function windowBrowserPopup({ url, disposition, postBody }: HandlerDetails, openTab: (url: string) => void): WindowOpenHandlerResponse {
  const isBlank = url === '' || url === 'about:blank';

  if (!isBlank && !/^https?:/iu.test(url)) {
    return { action: 'deny' };
  }

  if (disposition !== 'new-window' && !postBody && !isBlank) {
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

// The window has no address bar, so its title starts with the site it is on: a person must be able to see where they
// type a password.
export function windowBrowserPopupReady(popup: BrowserWindow, openTab: (url: string) => void): void {
  const { webContents } = popup;

  const windowPopupTitle = () => {
    const address = webContents.getURL();
    const host = URL.canParse(address) ? new URL(address).host : '';

    popup.setTitle([host, webContents.getTitle()].filter((part) => part !== '').join(' · '));
  };

  popup.on('page-title-updated', (event) => {
    event.preventDefault();
    windowPopupTitle();
  });
  webContents.on('did-navigate', windowPopupTitle);
  webContents.setWindowOpenHandler((details) => windowBrowserPopup(details, openTab));
  webContents.on('did-create-window', (next) => windowBrowserPopupReady(next, openTab));
}
