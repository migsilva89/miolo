import { BOT_NO_SPACE } from '@miolo/contracts';
import { browserFailEvent, browserIconEvent, browserMenuEvent, browserNavigateEvent, browserTitleEvent } from '../../types/browser.types';
import { browserAddress } from './browser-address.utils';
import { browserEventsWatch } from './browser-events.utils';
import { browserMenuOpen } from './browser-menu.utils';
import { browserSavedAddressKey, browserSavedRead, browserSavedTabsKey, browserSavedUsed, browserSavedUsedWrite, browserSavedWrite } from './browser-saved.utils';
import { browserTagDrop, browserTagHide, browserTagLoad, browserTagMake, browserTagPartition, browserTagShow } from './browser-tag.utils';
import { browserWatchTell } from './browser-watch.utils';
import { browserZoomForget } from './browser-zoom.utils';
import { BROWSER_FAIL_STOPPED } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

const browsers = new Map<string, BrowserTypes.BrowserEntry>();

export function browserFind(instanceId: string): BrowserTypes.BrowserEntry | null {
  return browsers.get(instanceId) ?? null;
}

export function browserIsAvailable(): boolean {
  return window.mioloWindow !== undefined;
}

export function browserChanged(entry: BrowserTypes.BrowserEntry) {
  entry.version += 1;

  for (const listener of entry.listeners) {
    listener();
  }

  browserWatchTell();
}

export function browserActive(entry: BrowserTypes.BrowserEntry): BrowserTypes.BrowserTab {
  return entry.tabs.find((tab) => tab.id === entry.active) ?? entry.tabs[0];
}

export function browserHidden(tab: BrowserTypes.BrowserTab) {
  tab.isVisible = false;
  browserTagHide(tab.tag, tab.stagedUntil > Date.now());
}

function browserPlace(entry: BrowserTypes.BrowserEntry) {
  const active = entry.tabs.find((tab) => tab.id === entry.shown) ?? browserActive(entry);
  const slot = entry.slot?.isConnected ? entry.slot : null;

  for (const tab of entry.tabs) {
    if (tab.isVisible && (tab !== active || !slot)) {
      browserHidden(tab);
    }
  }

  if (!slot) {
    entry.slot = null;
    entry.frame = 0;

    return;
  }

  if (active.problem !== null || slot.closest('[data-state="closed"]')) {
    browserHidden(active);
  } else {
    active.isVisible = true;
    browserTagShow(active.tag, slot, entry.shown !== null);
  }

  entry.frame = requestAnimationFrame(() => browserPlace(entry));
}

function browserAddressSet(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, address: string) {
  if (tab.address !== address) {
    Object.assign(tab, { address, title: '' });
    browserSavedWrite(entry);
  }

  browserChanged(entry);
}

function browserTabHear(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab) {
  const { tag } = tab;

  const browserTabSet = (change: Partial<BrowserTypes.BrowserTab>) => {
    Object.assign(tab, change);
    browserChanged(entry);
  };

  const browserTabMoved = (event: Event) => {
    const moved = browserNavigateEvent.safeParse(event).data;

    if (moved?.isMainFrame && /^https?:/u.test(moved.url)) {
      browserAddressSet(entry, tab, moved.url);
    }
  };

  tag.addEventListener('did-start-loading', () => browserTabSet({ isLoading: true }));
  tag.addEventListener('did-stop-loading', () => browserTabSet({ isLoading: false }));
  tag.addEventListener('did-navigate', (event) => {
    Object.assign(tab, { icon: null, problem: null });
    browserTabMoved(event);
  });
  tag.addEventListener('did-navigate-in-page', browserTabMoved);
  tag.addEventListener('page-title-updated', (event) => browserTabSet({ title: browserTitleEvent.safeParse(event).data?.title ?? tab.title }));
  tag.addEventListener('page-favicon-updated', (event) => browserTabSet({ icon: browserIconEvent.safeParse(event).data?.favicons.find((icon) => /^(?:https?|data):/u.test(icon)) ?? null }));
  tag.addEventListener('did-fail-load', (event) => {
    const failed = browserFailEvent.safeParse(event).data;

    if (failed?.isMainFrame && failed.errorCode !== BROWSER_FAIL_STOPPED) {
      browserTabSet({ problem: failed.validatedURL });
    }
  });
  tag.addEventListener('render-process-gone', () => browserTabSet({ problem: tab.address, isLoading: false }));
  tag.addEventListener('close', () => browserCloseTab(entry.instanceId, tab.id));
  tag.addEventListener('context-menu', (event) => {
    const click = browserMenuEvent.safeParse(event).data?.params;

    if (click) {
      void browserMenuOpen(entry.instanceId, tab, click, (link) => browserNewTab(entry.instanceId, link));
    }
  });
  browserEventsWatch(entry.instanceId, tab, {
    open: (address) => browserNewTab(entry.instanceId, address),
    close: () => browserCloseTab(entry.instanceId, tab.id),
    login: (login) => browserTabSet({ login }),
  });
}

function browserTabCreate(entry: BrowserTypes.BrowserEntry, id: string, address: string): BrowserTypes.BrowserTab {
  const tab: BrowserTypes.BrowserTab = {
    id,
    tag: browserTagMake(entry.instanceId, address),
    isVisible: false,
    isLoading: false,
    address,
    title: '',
    icon: null,
    problem: null,
    stagedUntil: 0,
    driver: null,
    user: null,
    holder: null,
    login: null,
  };

  browserTabHear(entry, tab);
  browserHidden(tab);
  document.body.append(tab.tag);

  return tab;
}

function browserCreate(instanceId: string): BrowserTypes.BrowserEntry {
  const saved = browserSavedRead(instanceId);

  const entry: BrowserTypes.BrowserEntry = {
    instanceId,
    tabs: [],
    active: saved.active,
    slot: null,
    shown: null,
    floatClosed: null,
    frame: 0,
    version: 0,
    listeners: new Set(),
  };

  entry.tabs = saved.tabs.map(({ id, address }) => browserTabCreate(entry, id, address));
  browsers.set(instanceId, entry);

  const used = browserSavedUsed();

  if (!used.includes(instanceId)) {
    browserSavedUsedWrite([...used, instanceId]);
  }

  return entry;
}

export function browserKey(instanceId: string, botId: string | null | undefined): string {
  return instanceId === BOT_NO_SPACE && botId ? `${BOT_NO_SPACE}/${botId}` : instanceId;
}

export function browserEntry(instanceId: string): BrowserTypes.BrowserEntry {
  return browsers.get(instanceId) ?? browserCreate(instanceId);
}

export function browserTabFind(tabId: string): BrowserTypes.BrowserTabFound | null {
  for (const entry of browsers.values()) {
    const tab = entry.tabs.find((each) => each.id === tabId);

    if (tab) {
      return { entry, tab };
    }
  }

  return null;
}

export function browserShow(instanceId: string, slot: HTMLElement, tabId: string | null = null) {
  const entry = browserEntry(instanceId);

  entry.slot = slot;
  Object.assign(entry, { shown: tabId }, tabId === null ? { floatClosed: null } : {});
  entry.frame ||= requestAnimationFrame(() => browserPlace(entry));
}

export function browserHide(instanceId: string, slot: HTMLElement) {
  const entry = browsers.get(instanceId);

  if (entry?.slot !== slot) {
    return;
  }

  entry.slot = null;

  for (const tab of entry.tabs) {
    browserHidden(tab);
  }
}

export function browserLoad(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, typed: string): BrowserTypes.BrowserTab {
  const address = browserAddress(typed);

  tab.problem = null;
  browserTagLoad(tab.tag, address);
  browserAddressSet(entry, tab, address);

  return tab;
}

export function browserOpen(instanceId: string, typed: string) {
  const entry = browserEntry(instanceId);

  browserLoad(entry, browserActive(entry), typed);
}

export function browserSelectTab(instanceId: string, tabId: string) {
  const entry = browserEntry(instanceId);

  if (entry.tabs.some((tab) => tab.id === tabId)) {
    entry.active = tabId;
    browserSavedWrite(entry);
    browserChanged(entry);
  }
}

export function browserTabAdd(entry: BrowserTypes.BrowserEntry, typed: string): BrowserTypes.BrowserTab {
  const tab = browserTabCreate(entry, crypto.randomUUID(), typed ? browserAddress(typed) : '');

  entry.tabs = [...entry.tabs, tab];
  browserSavedWrite(entry);
  browserChanged(entry);

  return tab;
}

export function browserNewTab(instanceId: string, typed: string): string {
  const tab = browserTabAdd(browserEntry(instanceId), typed);

  browserSelectTab(instanceId, tab.id);

  return tab.id;
}

export function browserCloseTab(instanceId: string, tabId: string) {
  const entry = browserEntry(instanceId);
  const index = entry.tabs.findIndex((tab) => tab.id === tabId);
  const closing = entry.tabs.find((tab) => tab.id === tabId);

  if (!closing) {
    return;
  }

  browserTagDrop(closing.tag);
  entry.tabs = entry.tabs.filter((tab) => tab !== closing);

  if (entry.tabs.length === 0) {
    entry.tabs = [browserTabCreate(entry, crypto.randomUUID(), '')];
  }

  if (entry.active === tabId) {
    entry.active = (entry.tabs.at(Math.min(index, entry.tabs.length - 1)) ?? browserActive(entry)).id;
  }

  browserSavedWrite(entry);
  browserChanged(entry);
}

export function browserForget(instanceIds: string[]) {
  const kept = new Set([...instanceIds, BOT_NO_SPACE]);
  const used = browserSavedUsed();
  const gone = used.filter((instanceId) => !kept.has(instanceId) && !instanceId.startsWith(`${BOT_NO_SPACE}/`));

  if (gone.length === 0 || !browserIsAvailable()) {
    return;
  }

  for (const instanceId of gone) {
    for (const tab of browsers.get(instanceId)?.tabs ?? []) {
      browserTagDrop(tab.tag);
    }

    browsers.delete(instanceId);
    localStorage.removeItem(browserSavedAddressKey(instanceId));
    localStorage.removeItem(browserSavedTabsKey(instanceId));
    browserZoomForget(instanceId);
    void window.mioloWindow?.tell({ browserClear: browserTagPartition(instanceId) }).catch(() => undefined);
  }

  browserSavedUsedWrite(used.filter((instanceId) => kept.has(instanceId)));
}

export function browserDriver(tab: BrowserTypes.BrowserTab): BrowserTypes.BrowserTabUser | null {
  return tab.driver && tab.driver.until > Date.now() ? tab.driver : null;
}

export function browserTakeOver(instanceId: string, tabId: string) {
  const entry = browserEntry(instanceId);
  const tab = entry.tabs.find((candidate) => candidate.id === tabId);

  if (tab) {
    tab.driver = null;
    browserChanged(entry);
  }
}
