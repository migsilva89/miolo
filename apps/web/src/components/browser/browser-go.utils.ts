import { browserNavigationWait } from './browser-navigation.utils';
import { browserScriptSettle } from './browser-script.utils';
import { BROWSER_BOT_IDLE_MS } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

export function browserGoLoad(tab: BrowserTypes.BrowserTab, address: string): BrowserTypes.BrowserTab {
  if (tab.tag.webviewId === null) {
    tab.tag.removeAttribute('html');
    tab.tag.setAttribute('src', address);
  } else {
    tab.tag.loadURL(address);
  }

  return tab;
}

export async function browserGo(go: () => BrowserTypes.BrowserTab): Promise<BrowserTypes.BrowserOutcome> {
  const tab = go();

  await browserNavigationWait(tab);
  await browserScriptSettle();

  return { result: { address: tab.address, tab: tab.id }, error: null };
}

export function browserGoIdle(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, close: (instanceId: string, tabId: string) => void) {
  const until = tab.driver?.until;

  setTimeout(() => {
    if (tab.driver?.until === until && !tab.holder && entry.active !== tab.id && entry.tabs.length > 1) {
      close(entry.instanceId, tab.id);
    }
  }, BROWSER_BOT_IDLE_MS);
}
