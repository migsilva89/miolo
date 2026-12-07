import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { randomUUID } from 'node:crypto';
import { match } from 'ts-pattern';
import { memoryBotScope, memorySpent } from '../memory/memory.utils';
import { modelStreamSearch } from '../model/model-stream.utils';
import { netFetchPinned, netResolve } from '../net/net.utils';
import {
  WEB_READ_BYTES_MAX,
  WEB_READ_KEEP_MS,
  WEB_READ_LOCAL,
  WEB_READ_MODEL_PROMPT,
  WEB_READ_MODEL_TIMEOUT_MS,
  WEB_READ_PART,
  WEB_READ_REDIRECTS_MAX,
  WEB_READ_TEXT_MIN,
  WEB_READ_TEXT_SCRIPTED,
  WEB_READ_TIMEOUT_MS,
  WEB_READ_USER_AGENT,
} from './web-read.constants';
import type * as WebReadTypes from '../../types/web-read.types';

const webReadKept = new Map<string, { at: number; page: WebReadTypes.WebReadPage }>();

const WEB_READ_BLOCKS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'FIGURE', 'FIGCAPTION', 'TABLE', 'BLOCKQUOTE', 'DL', 'DT', 'DD', 'UL', 'OL']);

export async function webReadRun(deps: WebReadTypes.WebReadDeps, url: string, from: number): Promise<string> {
  const address = URL.parse(url);

  if (!address || !/^https?:$/u.test(address.protocol)) {
    return 'Refused: web_read reads only http and https addresses.';
  }

  if ((await netResolve(address.hostname)).kind === 'local') {
    return WEB_READ_LOCAL;
  }

  [...webReadKept].filter(([, entry]) => Date.now() - entry.at >= WEB_READ_KEEP_MS).forEach(([key]) => webReadKept.delete(key));

  const kept = webReadKept.get(address.href);
  const found: WebReadTypes.WebReadTry = kept ? { kind: 'found', page: kept.page } : await webReadFind(deps, address);

  if (found.kind === 'skipped') {
    return found.reason;
  }

  const { page } = found;

  webReadKept.set(address.href, kept ?? { at: Date.now(), page });

  if (from > 0 && from >= page.text.length) {
    return `The page's text has only ${page.text.length} characters; there is nothing after ${from}.`;
  }

  const part = page.text.slice(from, from + WEB_READ_PART);
  const next = from + WEB_READ_PART;
  const rest = next < page.text.length ? `\n\n…(continues: call web_read again with from ${next}; ${page.text.length} characters in all)` : '';

  return `# ${page.title}\n${page.url}\n\n${part}${rest}`;
}

async function webReadFind(deps: WebReadTypes.WebReadDeps, address: URL): Promise<WebReadTypes.WebReadTry> {
  const layers = [() => webReadModel(deps, address), () => webReadDirect(address)];

  const outcome = await layers.reduce<Promise<WebReadTypes.WebReadOutcome>>(async (previous, layer) => {
    const done = await previous;

    if (done.page) {
      return done;
    }

    const tried = await layer().catch((error: unknown): WebReadTypes.WebReadTry => ({
      kind: 'skipped',
      reason: error instanceof Error ? error.message : 'The page could not be read.',
    }));

    return match(tried)
      .with({ kind: 'found' }, ({ page }) => ({ ...done, page }))
      .with({ kind: 'skipped' }, ({ reason }) => ({ ...done, reasons: reason ? [...done.reasons, reason] : done.reasons }))
      .exhaustive();
  }, Promise.resolve({ page: null, reasons: [] }));

  if (outcome.page) {
    return { kind: 'found', page: outcome.page };
  }

  const next = deps.target.browser
    ? 'Open it with browser_open instead.'
    : 'Your browser is off: the owner can turn it on in your Permissions page, then you can open it with browser_open.';

  return { kind: 'skipped', reason: `The page could not be read without the browser. ${outcome.reasons.join(' ')} ${next}` };
}

async function webReadModel({ webSearch, models, target }: WebReadTypes.WebReadDeps, address: URL): Promise<WebReadTypes.WebReadTry> {
  const selection = target.model ?? target.fallback;

  if (webSearch.queries.source() !== 'model' || !selection) {
    return { kind: 'skipped', reason: '' };
  }

  const usageId = randomUUID();

  const reply = await modelStreamSearch(models.runtime, {
    selection,
    systemPrompt: WEB_READ_MODEL_PROMPT,
    query: address.href,
    signal: AbortSignal.timeout(WEB_READ_MODEL_TIMEOUT_MS),
    kind: 'fetch',
    onUsage: (completion) => memorySpent(memoryBotScope(target.dir), completion, 'fetch', usageId).catch(() => undefined),
  });

  if (reply.kind === 'skipped') {
    return { kind: 'skipped', reason: '' };
  }

  const text = reply.text.trim();

  if (text.startsWith('FAILED:') || text.length < WEB_READ_TEXT_MIN) {
    return { kind: 'skipped', reason: '' };
  }

  const [first = '', ...rest] = text.split('\n');
  const title = /^Title:\s*(.*)$/u.exec(first)?.[1]?.trim();

  return { kind: 'found', page: { title: webReadFirst(title, address.hostname), url: address.href, text: (title ? rest.join('\n') : text).trim() } };
}

async function webReadDirect(address: URL): Promise<WebReadTypes.WebReadTry> {
  const fetched = await webReadFetch(address, 0);

  if (fetched.kind === 'refused') {
    return { kind: 'skipped', reason: fetched.reason };
  }

  const { response, url } = fetched;

  if (!response.ok) {
    const why = match(response.status)
      .with(401, 403, () => 'it refused a reader without a browser or a sign-in')
      .with(429, () => 'it asked to slow down')
      .otherwise(() => 'it failed');

    return { kind: 'skipped', reason: `The site answered ${response.status} (${why}).` };
  }

  const type = (response.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const body = await webReadBody(response);

  if (body === null) {
    return { kind: 'skipped', reason: 'The page is larger than 5 MB.' };
  }

  if (type === 'text/html' || type === 'application/xhtml+xml' || type === '') {
    return webReadHtml(body, url);
  }

  if (type.startsWith('text/') || type === 'application/json' || type.endsWith('+json') || type.endsWith('+xml') || type === 'application/xml') {
    return { kind: 'found', page: { title: webReadFirst(new URL(url).pathname.split('/').at(-1), new URL(url).hostname), url, text: body.trim() } };
  }

  return { kind: 'skipped', reason: `It is a file (${type}), not a page: download it with bash and read it.` };
}

function webReadHtml(html: string, url: string): WebReadTypes.WebReadTry {
  const { document } = parseHTML(html);
  const hasPassword = document.querySelector('input[type="password"]') !== null;
  const hasScripts = document.querySelectorAll('script[src]').length > 0;
  const whole = document.body.innerHTML;
  const article = new Readability(document).parse();
  const text = webReadMarkdown(article?.content ?? whole);
  const title = webReadFirst(article?.title?.trim(), document.querySelector('title')?.textContent.trim(), new URL(url).hostname);

  if ((hasPassword && text.length < WEB_READ_TEXT_MIN) || (hasScripts && text.length < WEB_READ_TEXT_SCRIPTED) || text === '') {
    const why = hasPassword ? 'The page asks to sign in.' : 'The page has almost no text without running its scripts.';

    return { kind: 'skipped', reason: why };
  }

  return { kind: 'found', page: { title, url, text } };
}

async function webReadBody(response: Response): Promise<string | null> {
  let size = 0;

  const limit = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.byteLength;

      if (size > WEB_READ_BYTES_MAX) {
        controller.error('The page is larger than 5 MB.');

        return;
      }

      controller.enqueue(chunk);
    },
  });

  return response.body ? new Response(response.body.pipeThrough(limit)).text().catch(() => null) : '';
}

function webReadFirst(...values: (string | undefined)[]): string {
  return values.find((value) => value !== undefined && value !== '') ?? '';
}

async function webReadFetch(address: URL, hops: number): Promise<WebReadTypes.WebReadFetched> {
  if (hops > WEB_READ_REDIRECTS_MAX) {
    return { kind: 'refused', reason: 'The page redirects too many times.' };
  }

  if (!/^https?:$/u.test(address.protocol)) {
    return { kind: 'refused', reason: 'The page redirects to an address that is not http or https.' };
  }

  const fetched = await netFetchPinned(address, {
    redirect: 'manual',
    headers: { 'User-Agent': WEB_READ_USER_AGENT, Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8' },
    signal: AbortSignal.timeout(WEB_READ_TIMEOUT_MS),
  }, WEB_READ_LOCAL);

  if (fetched.kind === 'refused') {
    return fetched;
  }

  const { response } = fetched;

  const location = response.status >= 300 && response.status < 400 ? response.headers.get('location') : null;
  const next = location ? URL.parse(location, address) : null;

  if (next) {
    await response.body?.cancel();

    return webReadFetch(next, hops + 1);
  }

  return { kind: 'response', response, url: address.href };
}

function webReadMarkdown(html: string): string {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  const lines = webReadNode(document.body, '').replace(/[ \t]+\n/gu, '\n').replace(/\n{3,}/gu, '\n\n');

  return lines.trim();
}

function webReadNode(node: ParentNode & Node, indent: string): string {
  return [...node.childNodes].map((child) => {
    if (child.nodeType === 3) {
      return (child.textContent ?? '').replace(/\s+/gu, ' ');
    }

    if (child.nodeType !== 1) {
      return '';
    }

    // SAFETY: nodeType 1 is an element.
    const element = child as Element;
    const tag = element.tagName.toUpperCase();
    const webReadInner = () => webReadNode(element, indent).trim();

    return match(tag)
      .with('SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'BUTTON', 'FORM', 'NAV', 'IFRAME', () => '')
      .with('H1', 'H2', 'H3', 'H4', 'H5', 'H6', () => `\n\n${'#'.repeat(Number(tag.slice(1)))} ${webReadInner()}\n\n`)
      .with('BR', () => '\n')
      .with('HR', () => '\n\n---\n\n')
      .with('PRE', () => `\n\n\`\`\`\n${element.textContent}\n\`\`\`\n\n`)
      .with('CODE', () => `\`${element.textContent}\``)
      .with('STRONG', 'B', () => `**${webReadInner()}**`)
      .with('EM', 'I', () => `*${webReadInner()}*`)
      .with('LI', () => `\n${indent}- ${webReadNode(element, `${indent}  `).trim()}`)
      .with('TR', () => `\n|${webReadNode(element, indent).trim()}`)
      .with('TD', 'TH', () => ` ${webReadInner()} |`)
      .with('IMG', () => {
        const alt = element.getAttribute('alt')?.trim();

        return alt ? `[image: ${alt}]` : '';
      })
      .otherwise(() => (WEB_READ_BLOCKS.has(tag) ? `\n\n${webReadNode(element, indent).trim()}\n\n` : webReadNode(element, indent)));
  }).join('');
}
