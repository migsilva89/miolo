import { browserScriptSettle } from './browser-script.utils';
import { BROWSER_BOT_IDLE_MS, BROWSER_SCRIPT_TIMEOUT_MS } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

function browserGoWait({ tag }: BrowserTypes.BrowserTab): Promise<void> {
  return new Promise((resolve) => {
    const browserGoDone = () => {
      clearTimeout(timer);
      tag.removeEventListener('did-stop-loading', browserGoDone);
      resolve();
    };

    const timer = setTimeout(browserGoDone, BROWSER_SCRIPT_TIMEOUT_MS);

    tag.addEventListener('did-stop-loading', browserGoDone);
  });
}

export async function browserGo(go: () => BrowserTypes.BrowserTab): Promise<BrowserTypes.BrowserOutcome> {
  const tab = go();

  await browserGoWait(tab);
  await browserScriptSettle();

  if (tab.problem) {
    return { result: null, error: `${tab.problem} did not open. Check the address, or try again later.` };
  }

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
