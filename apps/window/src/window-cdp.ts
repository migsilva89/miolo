import { BROWSER_CDP_EVENT, BROWSER_PARTITION_PREFIX, browserCdpAnswer } from '@miolo/contracts';
import { CString, dlopen, FFIType } from 'bun:ffi';
import { BrowserView } from 'electrobun/main';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { BrowserCdpAnswer, BrowserCdpMessage } from '@miolo/contracts';

// macOS: a bot's clicks and keys reach a space browser as real input through the DevTools protocol, sent inside this
// process by native/window-cdp.mm (built by scripts/cdp-bridge.ts). No debugging port is opened, and only the
// window's own page may ask, for a space browser's view. Windows (WebView2) has no bridge yet; the page then keeps
// its script input.
const WINDOW_CDP_LIBRARY = join(dirname(process.execPath), 'libmiolo_cdp.dylib');

const WINDOW_CDP_POLL_MS = 4;

const WINDOW_CDP_TIMEOUT_MS = 15_000;

const windowCdpMessage = z.object({
  id: z.number().optional(),
  result: z.unknown().optional(),
  error: z.object({ message: z.string() }).optional(),
  mioloAttached: z.literal(true).optional(),
  mioloError: z.string().optional(),
  message: z.object({ id: z.number() }).optional(),
});

function windowCdpLoad() {
  if (process.platform !== 'darwin' || !existsSync(WINDOW_CDP_LIBRARY)) {
    return null;
  }

  return dlopen(WINDOW_CDP_LIBRARY, {
    miolo_cdp_attach: { args: [FFIType.ptr], returns: FFIType.i32 },
    miolo_cdp_send: { args: [FFIType.i32, FFIType.ptr], returns: FFIType.void },
    miolo_cdp_detach: { args: [FFIType.i32], returns: FFIType.void },
    miolo_cdp_poll: { args: [], returns: FFIType.ptr },
    miolo_cdp_free: { args: [FFIType.ptr], returns: FFIType.void },
  }).symbols;
}

const windowCdpNative = windowCdpLoad();

interface WindowCdpWait {
  resolve: (answer: { result: unknown; error: string | null }) => void;
  timer: ReturnType<typeof setTimeout>;
}

const windowCdpHandles = new Map<number, number>();

const windowCdpAttaching = new Map<number, WindowCdpWait>();

const windowCdpWaiting = new Map<number, WindowCdpWait>();

let windowCdpNext = 1;

let windowCdpPoller: ReturnType<typeof setInterval> | undefined;

function windowCdpSettle(waits: Map<number, WindowCdpWait>, key: number, answer: { result: unknown; error: string | null }) {
  const wait = waits.get(key);

  if (wait) {
    waits.delete(key);
    clearTimeout(wait.timer);
    wait.resolve(answer);
  }
}

function windowCdpDrain() {
  if (!windowCdpNative) {
    return;
  }

  for (let raw = windowCdpNative.miolo_cdp_poll(); raw; raw = windowCdpNative.miolo_cdp_poll()) {
    const text = new CString(raw).toString();

    windowCdpNative.miolo_cdp_free(raw);
    windowCdpRoute(text);
  }

  if (windowCdpWaiting.size === 0 && windowCdpAttaching.size === 0) {
    clearInterval(windowCdpPoller);
    windowCdpPoller = undefined;
  }
}

function windowCdpRoute(text: string) {
  const split = text.indexOf('\n');
  const handle = Number(text.slice(0, split));
  const message = windowCdpMessage.safeParse(JSON.parse(text.slice(split + 1))).data;

  if (!message) {
    return;
  }

  if (message.mioloAttached || (message.mioloError && !message.message)) {
    windowCdpSettle(windowCdpAttaching, handle, { result: null, error: message.mioloError ?? null });

    return;
  }

  const id = message.id ?? message.message?.id;

  if (id !== undefined) {
    windowCdpSettle(windowCdpWaiting, id, {
      result: message.result ?? null,
      error: message.error?.message ?? message.mioloError ?? null,
    });
  }
}

function windowCdpWait(waits: Map<number, WindowCdpWait>, key: number): Promise<{ result: unknown; error: string | null }> {
  windowCdpPoller ??= setInterval(windowCdpDrain, WINDOW_CDP_POLL_MS);

  return new Promise((resolve) => {
    waits.set(key, {
      resolve,
      timer: setTimeout(() => windowCdpSettle(waits, key, { result: null, error: 'The page did not answer in time.' }), WINDOW_CDP_TIMEOUT_MS),
    });
  });
}

function windowCdpView(webviewId: number, mainId: number) {
  const view = BrowserView.getAll().find((candidate) => candidate.id === webviewId);

  if (!view || webviewId === mainId || view.isRemoved || !view.ptr || !view.partition?.startsWith(BROWSER_PARTITION_PREFIX)) {
    return null;
  }

  return view;
}

async function windowCdpHandle(webviewId: number, mainId: number): Promise<number | string> {
  const known = windowCdpHandles.get(webviewId);

  if (known !== undefined) {
    return known;
  }

  const view = windowCdpView(webviewId, mainId);

  if (!windowCdpNative) {
    return 'unavailable';
  }

  if (!view?.ptr) {
    return 'This tab is gone; call browser_tabs to see the open ones.';
  }

  const handle = windowCdpNative.miolo_cdp_attach(view.ptr);
  const attached = await windowCdpWait(windowCdpAttaching, handle);

  if (attached.error) {
    windowCdpNative.miolo_cdp_detach(handle);

    return attached.error;
  }

  windowCdpHandles.set(webviewId, handle);

  return handle;
}

// Drops the bridge of every view that is gone, so a closed tab's browser is not held.
function windowCdpPrune(mainId: number) {
  for (const [webviewId, handle] of windowCdpHandles) {
    if (!windowCdpView(webviewId, mainId)) {
      windowCdpHandles.delete(webviewId);
      windowCdpNative?.miolo_cdp_detach(handle);
    }
  }
}

export async function windowCdpRun({ browserCdp }: BrowserCdpMessage, mainId: number): Promise<BrowserCdpAnswer> {
  windowCdpPrune(mainId);

  const handle = await windowCdpHandle(browserCdp.webviewId, mainId);

  if (typeof handle === 'string' || !windowCdpNative) {
    return browserCdpAnswer.parse({
      id: browserCdp.id,
      result: null,
      error: typeof handle === 'string' ? handle : 'unavailable',
    });
  }

  const id = windowCdpNext++;
  const answer = windowCdpWait(windowCdpWaiting, id);

  const message = JSON.stringify({
    id,
    method: browserCdp.method,
    params: browserCdp.params,
  });

  windowCdpNative.miolo_cdp_send(handle, Buffer.from(`${message}\0`));

  const { result, error } = await answer;

  return browserCdpAnswer.parse({
    id: browserCdp.id,
    result,
    error,
  });
}

export function windowCdpAnswer(view: { executeJavascript: (js: string) => void }, answer: BrowserCdpAnswer) {
  view.executeJavascript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(BROWSER_CDP_EVENT)}, { detail: ${JSON.stringify(answer)} }))`);
}
