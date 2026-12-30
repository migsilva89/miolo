import { browserCdpQueue, browserCdpRun } from './browser-cdp.utils';
import { browserGo, browserGoIdle } from './browser-go.utils';
import { browserReadyDo } from './browser-ready.utils';
import { browserScriptSettle } from './browser-script.utils';
import { BROWSER_DRIVER_MS, BROWSER_HELD, BROWSER_STAGED_MS } from './browser.constants';
import { browserActive, browserChanged, browserCloseTab, browserDriver, browserEntry, browserHidden, browserKey, browserLoad, browserTabAdd } from './browser.utils';
import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserJob } from '@miolo/contracts';

function browserRunTabs(entry: BrowserTypes.BrowserEntry): BrowserTypes.BrowserOutcome {
  const tabs = entry.tabs.map((tab) => ({
    id: tab.id,
    address: tab.address,
    title: tab.title,
    isActive: tab.id === entry.active,
    driver: browserDriver(tab)?.name ?? null,
  }));

  return { result: { tabs }, error: null };
}

function browserRunStage(tab: BrowserTypes.BrowserTab) {
  tab.stagedUntil = Date.now() + BROWSER_STAGED_MS;

  if (!tab.isVisible) {
    browserHidden(tab);
  }

  setTimeout(() => {
    if (!tab.isVisible && tab.stagedUntil <= Date.now()) {
      browserHidden(tab);
    }
  }, BROWSER_STAGED_MS + 1);
}

function browserRunDriving(entry: BrowserTypes.BrowserEntry, tab: BrowserTypes.BrowserTab, job: BrowserJob) {
  tab.user = { botId: job.botId, name: job.botName };
  tab.driver = { ...tab.user, until: Date.now() + BROWSER_DRIVER_MS };
  browserRunStage(tab);
  browserChanged(entry);
  setTimeout(() => browserChanged(entry), BROWSER_DRIVER_MS);
  browserGoIdle(entry, tab, browserCloseTab);
}

export async function browserRun(job: BrowserJob): Promise<BrowserTypes.BrowserOutcome> {
  const key = browserKey(job.instanceId, job.botId);
  const entry = browserEntry(key);
  const { input } = job;

  if (input.action === 'tabs') {
    return browserRunTabs(entry);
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
    browserRunDriving(entry, blank, job);

    return browserGo(() => browserLoad(entry, blank, input.address));
  }

  if (input.action === 'open' && input.newTab) {
    return browserGo(() => {
      const added = browserTabAdd(entry, input.address);

      browserRunDriving(entry, added, job);

      return added;
    });
  }

  browserRunDriving(entry, tab, job);

  if (input.action === 'open') {
    return browserGo(() => browserLoad(entry, tab, input.address));
  }

  if (input.action === 'back') {
    return browserGo(() => {
      browserReadyDo(tab.tag, () => tab.tag.goBack());

      return tab;
    });
  }

  const outcome = await browserCdpQueue(tab.tag, async () => browserCdpRun(tab.tag, input));

  if (input.action !== 'read' && input.action !== 'shot') {
    await browserScriptSettle();
  }

  return outcome;
}
