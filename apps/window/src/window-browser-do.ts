import { BROWSER_DO_EVENT, browserDoAnswer } from '@miolo/contracts';
import Electrobun, { ContextMenu, Utils } from 'electrobun/main';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { z } from 'zod';
import type { BrowserDoAnswer, BrowserDoMessage, BrowserMenuItem } from '@miolo/contracts';
import type { ApplicationMenuItemConfig } from 'electrobun/main';

// A space browser's right-click menu, clipboard and image saving, asked by the window's page (browser-menu.utils.ts).
// The menu is the system's own, drawn by macOS or Windows.

interface WindowBrowserDoView {
  executeJavascript: (js: string) => void;
}

const WINDOW_IMAGE_MAX_BYTES = 50 * 1024 * 1024;

const WINDOW_IMAGE_TYPES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/avif': '.avif',
  'image/bmp': '.bmp',
};

const windowMenuClick = z.object({
  data: z.object({
    action: z.literal('miolo-browser'),
    data: z.object({ id: z.string(), action: z.string() }),
  }),
});

let windowMenuView: WindowBrowserDoView | null = null;

function windowBrowserAnswer(view: WindowBrowserDoView, answer: BrowserDoAnswer) {
  view.executeJavascript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(BROWSER_DO_EVENT)}, { detail: ${JSON.stringify(browserDoAnswer.parse(answer))} }))`);
}

function windowMenuItems(id: string, items: BrowserMenuItem[]): ApplicationMenuItemConfig[] {
  return items.map((item) => {
    if ('separator' in item) {
      return { type: 'separator' };
    }

    if ('submenu' in item) {
      return { label: item.label, submenu: windowMenuItems(id, item.submenu) };
    }

    return { label: item.label, action: 'miolo-browser', data: { id, action: item.action } };
  });
}

async function windowImageFetch(url: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  const response = await fetch(url, { redirect: 'follow' }).catch(() => null);
  const type = response?.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';

  if (!response?.ok || !type.startsWith('image/') || Number(response.headers.get('content-length') ?? 0) > WINDOW_IMAGE_MAX_BYTES) {
    return null;
  }

  const bytes = new Uint8Array(await response.arrayBuffer());

  return bytes.byteLength > WINDOW_IMAGE_MAX_BYTES ? null : { bytes, type };
}

// The file name from the address, with the extension its type says, and " (2)", " (3)"… when the name is taken.
function windowImageName(url: string, type: string): string {
  const folder = Utils.paths.downloads;
  const last = decodeURIComponent(new URL(url).pathname.split('/').at(-1) ?? '').replaceAll(/[\\/:*?"<>|]/gu, '').replaceAll(/\p{Cc}/gu, '').trim();
  const wanted = WINDOW_IMAGE_TYPES[type] ?? '';
  const base = (last.replace(/\.[^.]*$/u, '') || 'image').slice(0, 120);
  const extension = wanted || extname(last).toLowerCase();

  for (let count = 1; ; count += 1) {
    const name = count === 1 ? `${base}${extension}` : `${base} (${count})${extension}`;

    if (!existsSync(join(folder, name))) {
      return name;
    }
  }
}

async function windowBrowserValue(request: BrowserDoMessage['browserDo']): Promise<string | null> {
  if (request.do === 'copyText') {
    Utils.clipboardWriteText(request.text);

    return '';
  }

  if (request.do === 'readText') {
    return Utils.clipboardReadText();
  }

  if (request.do === 'copyImage') {
    Utils.clipboardWriteImage(new Uint8Array(Buffer.from(request.png, 'base64')));

    return '';
  }

  if (request.do === 'menu') {
    return null;
  }

  const image = await windowImageFetch(request.url);

  if (!image) {
    return null;
  }

  if (request.do === 'fetchImage') {
    return `data:${image.type};base64,${Buffer.from(image.bytes).toString('base64')}`;
  }

  const name = windowImageName(request.url, image.type);

  await Bun.write(join(Utils.paths.downloads, name), image.bytes);

  return name;
}

export function windowBrowserDo(view: WindowBrowserDoView, request: BrowserDoMessage['browserDo']) {
  if (request.do === 'menu') {
    windowMenuView = view;
    ContextMenu.showContextMenu(windowMenuItems(request.id, request.items));

    return;
  }

  void windowBrowserValue(request).then(
    (value) => windowBrowserAnswer(view, { id: request.id, value }),
    (error: unknown) => {
      console.error('A browser request failed:', error);
      windowBrowserAnswer(view, { id: request.id, value: null });
    },
  );
}

export function windowBrowserMenuWatch() {
  Electrobun.events.on('context-menu-clicked', (event: unknown) => {
    const click = windowMenuClick.safeParse(event).data?.data.data;

    if (click && windowMenuView) {
      windowBrowserAnswer(windowMenuView, { id: click.id, value: click.action });
    }
  });
}
