import { browserNavigation } from '../../types/browser.types';
import { BROWSER_SCRIPT_TIMEOUT_MS } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

export function browserNavigationWait(tab: BrowserTypes.BrowserTab): Promise<void> {
  return new Promise((resolve) => {
    const browserNavigationDone = () => {
      clearTimeout(timer);
      tab.tag.off('did-navigate', browserNavigationSeen);
      resolve();
    };

    const browserNavigationSeen = (event: CustomEvent) => {
      if (/^https?:/u.test(browserNavigation.safeParse(event.detail).data ?? '')) {
        browserNavigationDone();
      }
    };

    const timer = setTimeout(browserNavigationDone, BROWSER_SCRIPT_TIMEOUT_MS);

    tab.tag.on('did-navigate', browserNavigationSeen);
  });
}
