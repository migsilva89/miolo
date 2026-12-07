import { browserPage, WEB_SEARCH_KEYS } from '@miolo/contracts';
import { randomUUID } from 'node:crypto';
import { match } from 'ts-pattern';
import { browserOpened } from '../../types/browser.types';
import { webSearchBraveResponse, webSearchTabList, webSearchTavilyResponse } from '../../types/web-search.types';
import { memoryBotScope, memorySpent } from '../memory/memory.utils';
import { modelStreamSearch } from '../model/model-stream.utils';
import {
  WEB_SEARCH_DUCKDUCKGO,
  WEB_SEARCH_MODEL_PROMPT,
  WEB_SEARCH_MODEL_TIMEOUT_MS,
  WEB_SEARCH_NOTHING,
  WEB_SEARCH_SNIPPET_MAX,
  WEB_SEARCH_TIMEOUT_MS,
} from './web-search.constants';
import type * as WebSearchTypes from '../../types/web-search.types';
import type * as ContractsTypes from '@miolo/contracts';

const webSearchTabs = new Map<string, string>();

const webSearchQueue = new Map<string, Promise<WebSearchTypes.WebSearchTry>>();

export async function webSearchRun(deps: WebSearchTypes.WebSearchDeps, query: WebSearchTypes.WebSearchQuery): Promise<string> {
  const source = deps.webSearch.queries.source();
  const webSearchModelLayer = () => webSearchModel(deps, query);
  const chosenFirst = [...WEB_SEARCH_KEYS.filter((key) => key.provider === source), ...WEB_SEARCH_KEYS.filter((key) => key.provider !== source)];
  const general = chosenFirst.map((key) => () => webSearchGeneral(deps, key.provider, query));
  const own = WEB_SEARCH_KEYS.map((key) => () => webSearchKeyed(deps, key, query));

  const layers = [
    ...(source === 'model' ? [webSearchModelLayer, ...general, ...own] : [...general, ...own, webSearchModelLayer]),
    () => webSearchBrowser(deps, query),
  ];

  const outcome = await layers.reduce<Promise<WebSearchTypes.WebSearchOutcome>>(async (previous, layer) => {
    const done = await previous;

    if (done.found) {
      return done;
    }

    const tried = await layer().catch((error: unknown): WebSearchTypes.WebSearchTry => ({
      kind: 'skipped',
      reason: error instanceof Error ? error.message : 'The search failed.',
    }));

    return match(tried)
      .with({ kind: 'found' }, ({ found }) => ({ ...done, found }))
      .with({ kind: 'skipped' }, ({ reason }) => ({ ...done, reasons: reason ? [...done.reasons, reason] : done.reasons }))
      .exhaustive();
  }, Promise.resolve({ found: null, reasons: [] }));

  if (outcome.found) {
    return JSON.stringify(outcome.found);
  }

  return outcome.reasons.length === 0 ? WEB_SEARCH_NOTHING : `The web search found nothing. ${outcome.reasons.join(' ')}`;
}

async function webSearchModel(
  { models, target }: WebSearchTypes.WebSearchDeps,
  { query, count }: WebSearchTypes.WebSearchQuery,
): Promise<WebSearchTypes.WebSearchTry> {
  const selection = target.model ?? target.fallback;

  if (!selection) {
    return { kind: 'skipped', reason: '' };
  }

  const usageId = randomUUID();

  const reply = await modelStreamSearch(models.runtime, {
    selection,
    systemPrompt: WEB_SEARCH_MODEL_PROMPT.replace('{count}', String(count)),
    query,
    signal: AbortSignal.timeout(WEB_SEARCH_MODEL_TIMEOUT_MS),
    kind: 'search',
    onUsage: (completion) => memorySpent(memoryBotScope(target.dir), completion, 'search', usageId).catch(() => undefined),
  });

  if (reply.kind === 'skipped') {
    return { kind: 'skipped', reason: `The model's own search: ${reply.reason}` };
  }

  const [answer = '', sources = ''] = reply.text.split(/^\s*Sources:\s*$/mu);

  const results = sources.split('\n').flatMap((line) => {
    const [title = '', url = '', snippet = ''] = line.replace(/^\s*[-*]\s*/u, '').split(' | ').map((part) => part.trim());

    return /^https?:\/\//u.test(url) ? [{ title, url, snippet }] : [];
  });

  return results.length === 0 && answer.trim() === ''
    ? { kind: 'skipped', reason: 'The model\'s own search returned nothing.' }
    : { kind: 'found', found: { layer: 'model', answer: answer.trim() || null, results: results.slice(0, count) } };
}

async function webSearchGeneral(
  deps: WebSearchTypes.WebSearchDeps,
  provider: ContractsTypes.WebSearchProvider,
  query: WebSearchTypes.WebSearchQuery,
): Promise<WebSearchTypes.WebSearchTry> {
  const value = await deps.webSearch.queries.key(provider);

  return value ? webSearchProviderRun(provider, value, query) : { kind: 'skipped', reason: '' };
}

export async function webSearchProviderRun(
  provider: ContractsTypes.WebSearchProvider,
  token: string,
  query: WebSearchTypes.WebSearchQuery,
): Promise<WebSearchTypes.WebSearchTry> {
  return match(provider)
    .with('brave', () => webSearchBrave(token, query))
    .with('tavily', () => webSearchTavily(token, query))
    .exhaustive();
}

async function webSearchKeyed(
  deps: WebSearchTypes.WebSearchDeps,
  key: ContractsTypes.WebSearchKey,
  query: WebSearchTypes.WebSearchQuery,
): Promise<WebSearchTypes.WebSearchTry> {
  const seen = (await deps.secrets.seen(deps.target)).find((secret) => secret.name === key.name && secret.hosts.includes(key.host));
  const value = seen ? await deps.secrets.source.queries.value({ name: seen.qualified }) : null;

  if (!value) {
    return { kind: 'skipped', reason: '' };
  }

  return webSearchProviderRun(key.provider, value, query);
}

async function webSearchBrave(token: string, { query, count }: WebSearchTypes.WebSearchQuery): Promise<WebSearchTypes.WebSearchTry> {
  const address = new URL('https://api.search.brave.com/res/v1/web/search');

  address.searchParams.set('q', query);
  address.searchParams.set('count', String(count));

  const response = await fetch(address, {
    headers: { Accept: 'application/json', 'X-Subscription-Token': token },
    signal: AbortSignal.timeout(WEB_SEARCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    return { kind: 'skipped', reason: `Brave Search answered ${response.status}.` };
  }

  const results = webSearchBraveResponse.parse(await response.json()).web?.results ?? [];

  return {
    kind: 'found',
    found: {
      layer: 'brave',
      answer: null,
      results: results.slice(0, count).map(({ title, url, description }) => ({
        title: webSearchPlain(title),
        url,
        snippet: webSearchPlain(description),
      })),
    },
  };
}

async function webSearchTavily(token: string, { query, count }: WebSearchTypes.WebSearchQuery): Promise<WebSearchTypes.WebSearchTry> {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      query,
      max_results: count,
      include_answer: true,
    }),
    signal: AbortSignal.timeout(WEB_SEARCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    return { kind: 'skipped', reason: `Tavily answered ${response.status}.` };
  }

  const { answer, results } = webSearchTavilyResponse.parse(await response.json());

  return {
    kind: 'found',
    found: {
      layer: 'tavily',
      answer: answer ?? null,
      results: results.slice(0, count).map(({ title, url, content }) => ({ title, url, snippet: webSearchPlain(content) })),
    },
  };
}

async function webSearchBrowser(deps: WebSearchTypes.WebSearchDeps, query: WebSearchTypes.WebSearchQuery): Promise<WebSearchTypes.WebSearchTry> {
  if (!deps.target.browser) {
    return { kind: 'skipped', reason: '' };
  }

  const key = `${deps.target.instanceId}/${deps.target.botId}`;
  const previous = webSearchQueue.get(key);

  const next = (async () => {
    await previous?.catch(() => undefined);

    return webSearchBrowserSearch(deps, key, query);
  })();

  webSearchQueue.set(key, next);

  try {
    return await next;
  } finally {
    if (webSearchQueue.get(key) === next) {
      webSearchQueue.delete(key);
    }
  }
}

async function webSearchBrowserSearch(
  { browser, target }: WebSearchTypes.WebSearchDeps,
  key: string,
  { query, count }: WebSearchTypes.WebSearchQuery,
): Promise<WebSearchTypes.WebSearchTry> {
  const webSearchBrowserRun: WebSearchTypes.WebSearchBrowserRun = async (input, tab) => browser.actions.run({
    instanceId: target.instanceId,
    botId: target.botId,
    botName: target.name,
    tab,
    input,
  });

  const known = webSearchTabs.get(key) ?? await webSearchBrowserFind(target.instanceId, target.name, webSearchBrowserRun);
  const address = `${WEB_SEARCH_DUCKDUCKGO}${encodeURIComponent(query)}`;
  const reuse: ContractsTypes.BrowserAction = { action: 'open', address, newTab: false };
  const fresh: ContractsTypes.BrowserAction = { action: 'open', address, newTab: true };
  const reused = known ? await webSearchBrowserRun(reuse, known) : null;
  const opened = reused?.error === null ? reused : await webSearchBrowserRun(fresh, null);
  const tab = browserOpened.safeParse(opened.result).data?.tab ?? (reused?.error === null ? known : null);

  if (tab) {
    webSearchTabs.set(key, tab);
  } else {
    webSearchTabs.delete(key);

    return { kind: 'skipped', reason: `The browser search: ${opened.error ?? 'the page did not open.'}` };
  }

  const read = await webSearchBrowserRun({ action: 'read' }, tab);

  const page = browserPage.safeParse(read.result).data;

  if (!page) {
    return { kind: 'skipped', reason: `The browser search: ${read.error ?? 'the page could not be read.'}` };
  }

  const results = webSearchDuckResults(page.elements, page.text).slice(0, count);

  return results.length === 0
    ? { kind: 'skipped', reason: 'The browser search found no results; DuckDuckGo may be asking for a check, which the owner can pass in the Web pane.' }
    : { kind: 'found', found: { layer: 'browser', answer: null, results } };
}

async function webSearchBrowserFind(instanceId: string, botName: string, run: WebSearchTypes.WebSearchBrowserRun): Promise<string | null> {
  const claimed = new Set([...webSearchTabs].filter(([owner]) => owner.startsWith(`${instanceId}/`)).map(([, tab]) => tab));
  const listed = await run({ action: 'tabs' }, null);
  const tabs = webSearchTabList.safeParse(listed.result).data?.tabs ?? [];

  const found = tabs.find((tab) => tab.address.startsWith(WEB_SEARCH_DUCKDUCKGO) && !claimed.has(tab.id) && (tab.driver === null || tab.driver === botName));

  return found?.id ?? null;
}

function webSearchDuckResults(elements: ContractsTypes.BrowserElement[], text: string): WebSearchTypes.WebSearchResult[] {
  const byUrl = new Map<string, string[]>();

  elements.forEach(({ href, label }) => {
    const url = href ? webSearchDuckTarget(href) : null;

    if (url && label) {
      byUrl.set(url, [...(byUrl.get(url) ?? []), label]);
    }
  });

  return [...byUrl].map(([url, [title = '', ...rest]]) => ({
    title,
    url,
    snippet: webSearchDuckSnippet(rest.filter((label) => label.includes(' ')).sort((a, b) => b.length - a.length).at(0) ?? '', text),
  }));
}

function webSearchDuckSnippet(label: string, text: string): string {
  const start = label ? text.indexOf(label) : -1;

  return start === -1 ? label : (text.slice(start).split('\n').at(0) ?? label).trim().slice(0, WEB_SEARCH_SNIPPET_MAX);
}

function webSearchDuckTarget(href: string): string | null {
  const address = URL.parse(href);

  if (!address) {
    return null;
  }

  const isDuck = address.hostname === 'duckduckgo.com' || address.hostname.endsWith('.duckduckgo.com');
  const url = isDuck ? URL.parse(address.searchParams.get('uddg') ?? '') : address;

  return url && /^https?:$/u.test(url.protocol) && !url.hostname.endsWith('duckduckgo.com') ? url.href : null;
}

function webSearchPlain(html: string): string {
  return html.replace(/<[^>]+>/gu, '').replace(/&quot;/gu, '"').replace(/&#x27;|&#39;/gu, '\'').replace(/&amp;/gu, '&').replace(/\s+/gu, ' ').trim().slice(0, WEB_SEARCH_SNIPPET_MAX);
}
