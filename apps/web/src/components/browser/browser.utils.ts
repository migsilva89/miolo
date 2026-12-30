import { BOT_NO_SPACE, browserScriptMessage } from '@miolo/contracts';
import { browserCloseMessage, browserKeysMessage, browserMenuMessage, browserNavigation, browserTitleMessage } from '../../types/browser.types';
import { browserAddress } from './browser-address.utils';
import { browserCdpQueue, browserCdpRelease, browserCdpRun } from './browser-cdp.utils';
import { browserDownloadTrack } from './browser-download.utils';
import { browserGo, browserGoIdle, browserGoLoad } from './browser-go.utils';
import { browserKeysHeard } from './browser-keys.utils';
import { browserMaskIsClear, browserMaskSync } from './browser-mask.utils';
import { browserMenuOpen } from './browser-menu.utils';
import { browserSavedAddressKey, browserSavedRead, browserSavedTabsKey, browserSavedUsed, browserSavedUsedWrite, browserSavedWrite } from './browser-saved.utils';
import { browserScript, browserScriptSettle } from './browser-script.utils';
import { browserSendScript } from './browser-send.utils';
import { browserTagDrop, browserTagMake, browserTagPartition, browserTagWarm } from './browser-tag.utils';
import { browserWatchTell } from './browser-watch.utils';
import { browserZoomForget } from './browser-zoom.utils';
import { BROWSER_AWAY, BROWSER_BLANK, BROWSER_DRIVER_MS, BROWSER_HELD, BROWSER_MASKS, BROWSER_SCRIPT_TIMEOUT_MS, BROWSER_SETTLE_MS, BROWSER_SHOT_NO_BRIDGE, BROWSER_TAG } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserJob } from '@miolo/contracts';

const browsers = new Map<string, BrowserTypes.BrowserEntry>();

const browserScripts = new Map<string, BrowserTypes.BrowserScriptPending>();

export function browserFind(instanceId: string): BrowserTypes.BrowserEntry | null {
  return browsers.get(instanceId) ?? null;
}

export function browserIsAvailable(): boolean {
  return customElements.get(BROWSER_TAG) !== undefined;
}

export function browserWarmUsed() {
  for (const instanceId of new Set([BOT_NO_SPACE, ...browserSavedUsed()])) {
    void browserTagWarm(instanceId);
  }
}

function browserChanged(entry: BrowserTypes.BrowserEntry) {
  entry.version += 1;

  for (const listener of entry.listeners) {
    listener();
  }

  browserWatchTell();
}

export function browserActive(entry: BrowserTypes.BrowserEntry): BrowserTypes.BrowserTab {
  return entry.tabs.find((tab) => tab.id === entry.active) ?? entry.tabs[0];
}

function browserNativeHidden(tab: BrowserTypes.BrowserTab) {
  if (!tab.tag.isConnected) {
    return;
  }

  if (tab.tag.webviewId === null) {
    requestAnimationFrame(() => browserNativeHidden(tab));

    return;
  }

  if (tab.tag.hidden === tab.isVisible) {
    tab.tag.toggleHidden(!tab.isVisible);
  }
}

function browserPassthrough(tab: BrowserTypes.BrowserTab, isPassthrough: boolean) {
  if (tab.isPassthrough === isPassthrough || tab.tag.webviewId === null) {
    return;
  }

  tab.isPassthrough = isPassthrough;
  tab.tag.togglePassthrough(isPassthrough);
}

function browserVisible(tab: BrowserTypes.BrowserTab, isVisible: boolean) {
  if (tab.isVisible === isVisible) {
    return;
  }

  tab.isVisible = isVisible;
  tab.tag.style.visibility = isVisible ? 'visible' : 'hidden';

  if (isVisible) {
    browserCdpRelease(tab.tag);
  }

  browserNativeHidden(tab);

  if (!isVisible) {
    Object.assign(tab.tag.style, BROWSER_AWAY);
    browserPassthrough(tab, true);
  }
}

function browserPlace(entry: BrowserTypes.BrowserEntry) {
  const active = entry.tabs.find((tab) => tab.id === entry.shown) ?? browserActive(entry);

  for (const tab of entry.tabs) {
    if (tab !== active) {
      browserVisible(tab, false);
    }
  }

  if (!entry.slot?.isConnected) {
    entry.slot = null;
    entry.frame = 0;
    browserVisible(active, false);

    return;
  }

  browserVisible(active, browserMaskIsClear(entry.slot));

  if (active.isVisible) {
    const rect = entry.slot.getBoundingClientRect();

    browserPassthrough(active, entry.slot.closest('[data-resizing], [data-browser-passthrough]') !== null);
    browserMaskSync(active.tag);
    Object.assign(active.tag.style, {
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    });
  }

  entry.frame = requestAnimationFrame(() => browserPlace(entry));
}

function browserAddressSet(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, address: string) {
  tab.address = address;
  tab.title = '';
  browserSavedWrite(entry);
  browserChanged(entry);
}

function browserNavigated(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, address: string | undefined) {
  if (!address || !/^https?:/u.test(address)) {
    return;
  }

  browserAddressSet(entry, tab, address);
  setTimeout(() => tab.tag.executeJavascript(`${browserSendScript(tab.tag)}({ mioloTitle: document.title })`), BROWSER_SETTLE_MS);
}

function browserTabCreate(entry: BrowserTypes.BrowserEntry, id: string, address: string): BrowserTypes.BrowserTab {
  const tag = browserTagMake(entry.instanceId);

  tag.setAttribute('masks', BROWSER_MASKS);
  browserDownloadTrack(tag, entry.instanceId);
  tag.setAttribute(address ? 'src' : 'html', address || BROWSER_BLANK);
  Object.assign(tag.style, {
    position: 'fixed',
    display: 'block',
    left: '0',
    top: '0',
    width: '0',
    height: '0',
  });

  const tab: BrowserTypes.BrowserTab = {
    id,
    tag,
    isVisible: true,
    isPassthrough: false,
    address,
    title: '',
    driver: null,
    user: null,
    holder: null,
  };

  tag.on('did-navigate', (event) => browserNavigated(entry, tab, browserNavigation.safeParse(event.detail).data));
  tag.on('did-navigate-in-page', (event) => browserNavigated(entry, tab, browserNavigation.safeParse(event.detail).data));
  tag.on('host-message', (event) => {
    if (browserCloseMessage.safeParse(event.detail).success) {
      browserCloseTab(entry.instanceId, tab.id);

      return;
    }

    if (browserKeysHeard(entry.instanceId, browserKeysMessage.safeParse(event.detail).data)) {
      return;
    }

    const menu = browserMenuMessage.safeParse(event.detail).data;

    if (menu) {
      void browserMenuOpen(entry.instanceId, tab, menu.mioloMenu, (link) => browserNewTab(entry.instanceId, link));

      return;
    }

    const title = browserTitleMessage.safeParse(event.detail).data;

    if (title) {
      tab.title = title.mioloTitle;
      browserChanged(entry);

      return;
    }

    const message = browserScriptMessage.safeParse(event.detail).data;
    const pending = message ? browserScripts.get(message.mioloJob) : undefined;

    if (!message || !pending) {
      return;
    }

    browserScripts.delete(message.mioloJob);
    pending({ result: message.result, error: message.error });
  });
  tag.on('new-window-open', (event) => {
    const opened = browserNavigation.safeParse(event.detail).data;

    if (opened) {
      browserNewTab(entry.instanceId, opened);
    }
  });

  void browserTagWarm(entry.instanceId).then(() => {
    if (browsers.get(entry.instanceId) !== entry || !entry.tabs.includes(tab)) {
      return;
    }

    tab.isVisible = true;
    document.body.append(tag);
    browserVisible(tab, false);
  });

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
    browserVisible(tab, false);
  }
}

function browserLoad(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, typed: string): BrowserTypes.BrowserTab {
  browserGoLoad(tab, browserAddress(typed));
  browserAddressSet(entry, tab, browserAddress(typed));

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

function browserTabAdd(entry: BrowserTypes.BrowserEntry, typed: string): BrowserTypes.BrowserTab {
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
    window.__electrobunSendToHost?.({ browserClear: browserTagPartition(instanceId) });
  }

  browserSavedUsedWrite(used.filter((instanceId) => kept.has(instanceId)));
}

function browserEvaluate(tab: BrowserTypes.BrowserTab, job: BrowserJob): Promise<BrowserTypes.BrowserOutcome> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      browserScripts.delete(job.id);
      resolve({ result: null, error: 'The page did not answer in time.' });
    }, BROWSER_SCRIPT_TIMEOUT_MS);

    browserScripts.set(job.id, (outcome) => {
      clearTimeout(timer);
      resolve(outcome);
    });
    tab.tag.executeJavascript(browserScript(job.id, job.input, browserSendScript(tab.tag)));
  });
}

function browserTabsOf(entry: BrowserTypes.BrowserEntry): BrowserTypes.BrowserOutcome {
  const tabs = entry.tabs.map((tab) => ({
    id: tab.id,
    address: tab.address,
    title: tab.title,
    isActive: tab.id === entry.active,
    driver: browserDriver(tab)?.name ?? null,
  }));

  return { result: { tabs }, error: null };
}

function browserDriving(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, job: BrowserJob) {
  tab.user = { botId: job.botId, name: job.botName };
  tab.driver = { ...tab.user, until: Date.now() + BROWSER_DRIVER_MS };
  browserChanged(entry);
  setTimeout(() => browserChanged(entry), BROWSER_DRIVER_MS);
  browserGoIdle(entry, tab, browserCloseTab);
}

async function browserDrive<T>(tab: BrowserTypes.BrowserTab, run: () => Promise<T>): Promise<T> {
  if (tab.isVisible || tab.tag.webviewId === null) {
    return run();
  }

  tab.tag.toggleHidden(false);

  try {
    return await run();
  } finally {
    browserNativeHidden(tab);
  }
}

export async function browserRun(job: BrowserJob): Promise<BrowserTypes.BrowserOutcome> {
  const key = browserKey(job.instanceId, job.botId);
  const entry = browserEntry(key);
  const { input } = job;

  await browserTagWarm(key);

  if (input.action === 'tabs') {
    return browserTabsOf(entry);
  }

  const named = entry.tabs.find((tab) => tab.id === job.tab);

  if (job.tab && !named && !(input.action === 'open' && input.newTab)) {
    return { result: null, error: `There is no tab ${job.tab} any more; call browser_tabs to see the open ones.` };
  }

  const tab = named ?? browserActive(entry);

  if (input.action === 'hold') {
    tab.holder = input.isHeld ? { botId: job.botId, name: job.botName } : null;
    browserChanged(entry);

    return { result: { address: tab.address, tab: tab.id }, error: null };
  }

  if (tab.holder && !(input.action === 'open' && input.newTab)) {
    return { result: null, error: BROWSER_HELD };
  }

  if (input.action === 'close') {
    browserCloseTab(key, tab.id);

    return { result: { done: true }, error: null };
  }

  const blank = entry.tabs.find((each) => each.address === '' && !each.user && !each.holder);

  if (input.action === 'open' && input.newTab && blank) {
    browserDriving(entry, blank, job);

    return browserGo(() => browserLoad(entry, blank, input.address));
  }

  if (input.action === 'open' && input.newTab) {
    return browserGo(() => {
      const added = browserTabAdd(entry, input.address);

      browserDriving(entry, added, job);

      return added;
    });
  }

  browserDriving(entry, tab, job);

  if (input.action === 'open') {
    return browserGo(() => browserLoad(entry, tab, input.address));
  }

  if (input.action === 'back') {
    return browserGo(() => {
      tab.tag.goBack();

      return tab;
    });
  }

  const browserInput = () => browserDrive(tab, () => browserCdpRun(tab.tag, input, tab.isVisible));
  const browserFallback = () => (input.action === 'shot' ? { result: null, error: BROWSER_SHOT_NO_BRIDGE } : browserEvaluate(tab, job));
  const outcome = await browserCdpQueue(tab.tag, async () => await browserInput() ?? browserFallback());

  if (input.action !== 'read' && input.action !== 'shot') {
    await browserScriptSettle();
  }

  return outcome;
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
