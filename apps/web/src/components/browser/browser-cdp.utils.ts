import { browserCdpAnswer, browserPage, browserShot } from '@miolo/contracts';
import { browserCdpEvaluated, browserCdpShotAbout, browserCdpShotData, browserCdpTarget } from '../../types/browser.types';
import { browserScriptRead } from './browser-script.utils';
import { browserTagId } from './browser-tag.utils';
import { BROWSER_CDP_FRAME, BROWSER_CDP_KEYS, BROWSER_CDP_ODD, BROWSER_CDP_QUEUE_MS, BROWSER_CDP_SELECT_ALL, BROWSER_CDP_SHOT_QUALITY } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserAction } from '@miolo/contracts';

const browserCdpQueues = new WeakMap<BrowserTypes.BrowserTag, Promise<BrowserTypes.BrowserOutcome>>();

async function browserCdp(tag: BrowserTypes.BrowserTag, method: string, params: BrowserTypes.BrowserCdpParams = {}): Promise<BrowserTypes.BrowserCdpStep> {
  const webviewId = browserTagId(tag);

  if (webviewId === null || !window.mioloWindow) {
    return { value: null, error: 'The tab is still opening; try again in a moment.' };
  }

  const answer = browserCdpAnswer.safeParse(await window.mioloWindow.tell({ browserCdp: { webviewId, method, params } }).catch(() => null)).data;

  return answer ? { value: answer.result, error: answer.error } : { value: null, error: BROWSER_CDP_ODD };
}

async function browserCdpEvaluate(tag: BrowserTypes.BrowserTag, expression: string): Promise<BrowserTypes.BrowserCdpStep> {
  const sent = await browserCdp(tag, 'Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });

  if (sent.error) {
    return sent;
  }

  const evaluated = browserCdpEvaluated.safeParse(sent.value).data;

  if (!evaluated) {
    return { value: null, error: BROWSER_CDP_ODD };
  }

  const thrown = evaluated.exceptionDetails;

  if (thrown) {
    return { value: null, error: (thrown.exception?.description ?? thrown.text).replace(/^Error: /u, '').split('\n')[0] };
  }

  return { value: evaluated.result.value, error: null };
}

function browserCdpTargetScript(ref: number): string {
  return `(() => {
    const element = document.querySelector('[data-miolo-ref="${ref}"]');
    if (!element) throw new Error('No element ${ref} on this page: read the page again.');
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) throw new Error('Element ${ref} is hidden now: read the page again.');
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    const isSelect = element.tagName === 'SELECT';
    return { x, y, isHit: !!hit && (hit === element || element.contains(hit) || hit.contains(element)), isSelect, options: isSelect ? [...element.options].map((option) => option.label.trim()) : [] };
  })()`;
}

function browserCdpSeries(steps: (() => Promise<BrowserTypes.BrowserCdpStep>)[]): Promise<string | null> {
  return steps.reduce<Promise<string | null>>(async (previous, step) => (await previous) ?? (await step()).error, Promise.resolve(null));
}

function browserCdpClickAt(tag: BrowserTypes.BrowserTag, x: number, y: number): Promise<string | null> {
  return browserCdpSeries(['mouseMoved', 'mousePressed', 'mouseReleased'].map((type) => () => browserCdp(tag, 'Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: type === 'mouseMoved' ? 'none' : 'left',
    clickCount: type === 'mouseMoved' ? 0 : 1,
  })));
}

function browserCdpKey(tag: BrowserTypes.BrowserTag, key: string, modifiers = 0, commands: string[] = []): Promise<string | null> {
  const known = BROWSER_CDP_KEYS.get(key);
  const isChar = known === undefined && key.length === 1;

  if (!known && !isChar) {
    return Promise.resolve(`Miolo cannot press ${key}. Use Enter, Tab, Escape, Backspace, Delete, the arrow keys, Home, End, PageUp, PageDown or one character.`);
  }

  const code = known?.code ?? (/^[a-z]$/iu.test(key) ? `Key${key.toUpperCase()}` : '');
  const windowsVirtualKeyCode = known?.keyCode ?? key.toUpperCase().charCodeAt(0);
  const typed = known ? known.text : key;
  const text = modifiers === 0 ? typed : undefined;

  return browserCdpSeries([
    () => browserCdp(tag, 'Input.dispatchKeyEvent', {
      type: text ? 'keyDown' : 'rawKeyDown',
      key,
      code,
      windowsVirtualKeyCode,
      text,
      unmodifiedText: text,
      modifiers,
      commands,
    }),
    () => browserCdp(tag, 'Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode,
      modifiers,
    }),
  ]);
}

function browserCdpFocus(tag: BrowserTypes.BrowserTag, ref: number) {
  return browserCdpEvaluate(tag, `document.querySelector('[data-miolo-ref="${ref}"]').focus()`);
}

async function browserCdpChoose(tag: BrowserTypes.BrowserTag, ref: number, options: string[], text: string): Promise<string | null> {
  const wanted = text.trim().toLowerCase();
  const option = options.find((label) => label.toLowerCase() === wanted) ?? options.find((label) => label.toLowerCase().startsWith(wanted));

  if (!option) {
    return `Element ${ref} is a list; its options are: ${options.join(', ')}. Type one of them.`;
  }

  const failed = await browserCdpSeries([
    () => browserCdpFocus(tag, ref),
    ...Array.from(option, (character) => async () => ({ value: null, error: await browserCdpKey(tag, character) })),
  ]);

  if (failed) {
    return failed;
  }

  const chosen = await browserCdpEvaluate(tag, `(() => { const list = document.querySelector('[data-miolo-ref="${ref}"]'); return list.options[list.selectedIndex]?.label.trim() ?? ''; })()`);

  return chosen.error ?? (chosen.value === option ? null : `The list did not take "${option}"; it shows "${String(chosen.value)}".`);
}

function browserCdpDrawn(tag: BrowserTypes.BrowserTag) {
  return browserCdp(tag, 'Page.captureScreenshot', { format: 'jpeg', quality: 1 });
}

async function browserCdpInput(tag: BrowserTypes.BrowserTag, input: BrowserAction & { action: 'click' | 'type' }): Promise<string | null> {
  const found = await browserCdpEvaluate(tag, browserCdpTargetScript(input.ref));

  if (found.error) {
    return found.error;
  }

  const target = browserCdpTarget.safeParse(found.value).data;

  if (!target) {
    return BROWSER_CDP_ODD;
  }

  if (target.isSelect) {
    return input.action === 'type'
      ? browserCdpChoose(tag, input.ref, target.options, input.text)
      : `Element ${input.ref} is a list; choose an option with browser_type and its name: ${target.options.join(', ')}.`;
  }

  if (!target.isHit && input.action === 'click') {
    return `Something covers element ${input.ref} (a banner or a dialog). Read the page again and close it first.`;
  }

  const focused = target.isHit ? await browserCdpClickAt(tag, target.x, target.y) : (await browserCdpFocus(tag, input.ref)).error;

  if (focused || input.action === 'click') {
    return focused;
  }

  const { text } = input;

  return browserCdpSeries([
    async () => ({ value: null, error: await browserCdpKey(tag, 'a', BROWSER_CDP_SELECT_ALL, ['selectAll']) }),
    async () => (text ? browserCdp(tag, 'Input.insertText', { text }) : { value: null, error: await browserCdpKey(tag, 'Backspace') }),
  ]);
}

async function browserCdpShot(tag: BrowserTypes.BrowserTag): Promise<BrowserTypes.BrowserOutcome> {
  const about = await browserCdpEvaluate(tag, '({ address: location.href, title: document.title })');

  if (about.error) {
    return { result: null, error: about.error };
  }

  const taken = await browserCdp(tag, 'Page.captureScreenshot', { format: 'jpeg', quality: BROWSER_CDP_SHOT_QUALITY });
  const data = browserCdpShotData.safeParse(taken.value).data;
  const page = browserCdpShotAbout.safeParse(about.value).data;

  if (!data || !page) {
    return { result: null, error: taken.error ?? BROWSER_CDP_ODD };
  }

  const shot = browserShot.parse({
    image: data.data,
    mediaType: 'image/jpeg',
    ...page,
  });

  return { result: shot, error: null };
}

async function browserCdpAct(tag: BrowserTypes.BrowserTag, input: BrowserAction): Promise<BrowserTypes.BrowserOutcome> {
  if (input.action === 'shot') {
    return browserCdpShot(tag);
  }

  if (input.action === 'read') {
    const read = await browserCdpEvaluate(tag, browserScriptRead());

    const page = browserPage.safeParse(read.value).data;

    return page ? { result: page, error: null } : { result: null, error: read.error ?? BROWSER_CDP_ODD };
  }

  let error: string | null = `Miolo cannot ${input.action} through input.`;

  if (input.action === 'click' || input.action === 'type' || input.action === 'press') {
    await browserCdpDrawn(tag);
  }

  if (input.action === 'press') {
    error = await browserCdpKey(tag, input.key);
  }

  if (input.action === 'click' || input.action === 'type') {
    error = await browserCdpInput(tag, input);
  }

  return error ? { result: null, error } : { result: { done: true }, error: null };
}

export async function browserCdpRun(tag: BrowserTypes.BrowserTag, input: BrowserAction): Promise<BrowserTypes.BrowserOutcome> {
  const { error } = await browserCdpEvaluate(tag, BROWSER_CDP_FRAME);

  return error ? { result: null, error } : browserCdpAct(tag, input);
}

export function browserCdpQueue(tag: BrowserTypes.BrowserTag, run: () => Promise<BrowserTypes.BrowserOutcome>): Promise<BrowserTypes.BrowserOutcome> {
  const queuedAt = Date.now();

  const turn = (browserCdpQueues.get(tag) ?? Promise.resolve({ result: null, error: null })).then(async () => (Date.now() - queuedAt > BROWSER_CDP_QUEUE_MS
    ? { result: null, error: 'This tab was still busy with a previous action that ran over its time, so this one was skipped. Read the page, then try again.' }
    : run()));

  browserCdpQueues.set(tag, turn.catch(() => ({ result: null, error: null })));

  return turn;
}
