import { BROWSER_FLOAT_MARGIN } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

export function browserFloatTab(entry: BrowserTypes.BrowserEntry | null): BrowserTypes.BrowserTab | null {
  if (!entry) {
    return null;
  }

  const held = entry.tabs.find((tab) => tab.holder !== null);

  if (held) {
    return held;
  }

  return entry.tabs.reduce<BrowserTypes.BrowserTab | null>((latest, tab) => ((tab.driver?.until ?? 0) > (latest?.driver?.until ?? 0) ? tab : latest), null);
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
