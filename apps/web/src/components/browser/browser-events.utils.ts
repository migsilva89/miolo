import { BROWSER_TAB_EVENT, browserTabEvent } from '@miolo/contracts';
import { browserDownloadShow } from './browser-download.utils';
import { browserFindOpen } from './browser-find.utils';
import { browserLoginTell } from './browser-login.utils';
import { browserReadyDo } from './browser-ready.utils';
import { browserTagId } from './browser-tag.utils';
import type * as BrowserTypes from '../../types/browser.types';

function browserEventsKey(instanceId: string, tag: BrowserTypes.BrowserTag, key: BrowserTypes.BrowserEventsKey, actions: BrowserTypes.BrowserEventsActions) {
  const run = new Map([
    ['f', () => browserFindOpen(instanceId)],
    ['t', () => actions.open('')],
    ['w', actions.close],
    ['r', () => tag.reload()],
    ['[', () => tag.goBack()],
    [']', () => tag.goForward()],
    ['l', () => {
      tag.blur();
      document.querySelector<HTMLInputElement>('input[aria-label="Address"]')?.focus();
    }],
  ]);

  const own = key.type === 'keydown' ? run.get(key.key.toLowerCase()) : undefined;

  if (own) {
    browserReadyDo(tag, own);

    return;
  }

  window.dispatchEvent(new KeyboardEvent(key.type, key));
}

export function browserEventsWatch(instanceId: string, tab: BrowserTypes.BrowserTab, actions: BrowserTypes.BrowserEventsActions) {
  const browserEventsHear = (event: Event) => {
    if (!tab.tag.isConnected) {
      window.removeEventListener(BROWSER_TAB_EVENT, browserEventsHear);

      return;
    }

    const heard = browserTabEvent.safeParse(event instanceof CustomEvent ? event.detail : null).data;

    if (!heard || heard.webviewId !== browserTagId(tab.tag)) {
      return;
    }

    if (heard.tab.do === 'open') {
      actions.open(heard.tab.url);
    } else if (heard.tab.do === 'key') {
      browserEventsKey(instanceId, tab.tag, heard.tab, actions);
    } else if (heard.tab.do === 'login') {
      actions.login(heard.tab.offer);
    } else {
      browserDownloadShow(instanceId, { state: heard.tab.state, name: heard.tab.name });
    }
  };

  window.addEventListener(BROWSER_TAB_EVENT, browserEventsHear);
  browserReadyDo(tab.tag, () => {
    const webviewId = browserTagId(tab.tag);

    if (webviewId !== null) {
      void browserLoginTell({ do: 'ask', webviewId });
    }
  });
}
