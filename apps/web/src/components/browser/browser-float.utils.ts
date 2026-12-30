import { browserWatchTell } from './browser-watch.utils';
import { BROWSER_FLOAT_MARGIN } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

export function browserFloatTab(entry: BrowserTypes.BrowserEntry | null): BrowserTypes.BrowserTab | null {
  if (!entry) {
    return null;
  }

  const held = entry.tabs.find((tab) => tab.holder !== null);

  if (held) {
    return entry.floatClosed?.holder === held.holder ? null : held;
  }

  if (entry.floatClosed) {
    return null;
  }

  return entry.tabs.reduce<BrowserTypes.BrowserTab | null>((latest, tab) => ((tab.driver?.until ?? 0) > (latest?.driver?.until ?? 0) ? tab : latest), null);
}

export function browserFloatClose(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab) {
  entry.floatClosed = { holder: tab.holder };
  browserWatchTell();
}

export function browserFloatClamp(value: number, room: number): number {
  return Math.min(Math.max(BROWSER_FLOAT_MARGIN, value), Math.max(BROWSER_FLOAT_MARGIN, room - BROWSER_FLOAT_MARGIN));
}

export function browserFloatStatus(isWaiting: boolean, isLive: boolean): string {
  if (isWaiting) {
    return 'waiting';
  }

  return isLive ? 'live' : 'done';
}
