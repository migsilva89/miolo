import { browserSaved, browserUsed } from '../../types/browser.types';
import { BROWSER_USED_KEY } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

export function browserSavedAddressKey(instanceId: string): string {
  return `miolo.browser.${instanceId}.address`;
}

export function browserSavedTabsKey(instanceId: string): string {
  return `miolo.browser.${instanceId}.tabs`;
}

export function browserSavedUsed(): string[] {
  return browserUsed.parse(JSON.parse(localStorage.getItem(BROWSER_USED_KEY) ?? '[]'));
}

export function browserSavedUsedWrite(ids: string[]) {
  localStorage.setItem(BROWSER_USED_KEY, JSON.stringify(ids));
}

export function browserSavedRead(instanceId: string): BrowserTypes.BrowserSaved {
  const raw = localStorage.getItem(browserSavedTabsKey(instanceId));
  const saved = raw ? browserSaved.safeParse(JSON.parse(raw)).data : undefined;

  if (saved) {
    return saved;
  }

  const id = crypto.randomUUID();
  const address = localStorage.getItem(browserSavedAddressKey(instanceId)) ?? '';

  localStorage.removeItem(browserSavedAddressKey(instanceId));

  return { tabs: [{ id, address }], active: id };
}

export function browserSavedWrite(entry: BrowserTypes.BrowserEntry) {
  const saved: BrowserTypes.BrowserSaved = { tabs: entry.tabs.map(({ id, address }) => ({ id, address })), active: entry.active };

  localStorage.setItem(browserSavedTabsKey(entry.instanceId), JSON.stringify(saved));
}
