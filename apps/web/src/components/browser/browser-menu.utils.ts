import { browserDo } from './browser-do.utils';
import { browserDownloadShow } from './browser-download.utils';
import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserMenuItem } from '@miolo/contracts';

const browserMenuAsks = new Map<string, BrowserTypes.BrowserMenuAsk>();

const BROWSER_MENU_ASK = 'ask:';

const BROWSER_MENU_IMAGE: BrowserMenuItem[] = [
  { label: 'Open image in new tab', action: 'open-image' },
  { label: 'Save image', action: 'save-image' },
  { label: 'Copy image', action: 'copy-image' },
  { label: 'Copy image address', action: 'copy-image-address' },
];

function browserMenuText(click: BrowserTypes.BrowserMenuClick): BrowserMenuItem[] {
  const isSelected = click.selection !== '';

  const items: BrowserMenuItem[] = [
    ...click.isEditable && isSelected ? [{ label: 'Cut', action: 'cut' }] : [],
    ...isSelected ? [{ label: 'Copy', action: 'copy' }] : [],
    ...click.isEditable ? [{ label: 'Paste', action: 'paste' }, { label: 'Select all', action: 'select-all' }] : [],
  ];

  return items;
}

export function browserMenuAskSet(browserId: string, ask: BrowserTypes.BrowserMenuAsk | null): () => void {
  if (ask) {
    browserMenuAsks.set(browserId, ask);
  } else {
    browserMenuAsks.delete(browserId);
  }

  return () => {
    if (browserMenuAsks.get(browserId) === ask) {
      browserMenuAsks.delete(browserId);
    }
  };
}

function browserMenuItems(click: BrowserTypes.BrowserMenuClick, bots: BrowserTypes.BrowserMenuBot[]): BrowserMenuItem[] {
  const isLink = /^https?:/iu.test(click.link);
  const isImage = /^https?:/iu.test(click.image);

  const groups: BrowserMenuItem[][] = [
    isLink ? [{ label: 'Open link in new tab', action: 'open-link' }, { label: 'Copy link address', action: 'copy-link' }] : [],
    isImage ? BROWSER_MENU_IMAGE : [],
    browserMenuText(click),
    (isLink || isImage || click.selection.trim()) && bots.length > 0
      ? [{ label: 'Ask a bot', submenu: bots.map((bot) => ({ label: bot.name, action: `${BROWSER_MENU_ASK}${bot.id}` })) }]
      : [],
    [{ label: 'Back', action: 'back' }, { label: 'Forward', action: 'forward' }, { label: 'Reload', action: 'reload' }],
  ];

  return groups.filter((group) => group.length > 0).flatMap((group, index) => (index === 0 ? group : [{ separator: true as const }, ...group]));
}

function browserMenuAskText(click: BrowserTypes.BrowserMenuClick, tab: BrowserTypes.BrowserTab): string {
  const selection = click.selection.trim();

  const lines = [
    selection ? selection.split('\n').map((line) => `> ${line}`).join('\n') : null,
    /^https?:/iu.test(click.link) ? `Link: ${click.link}` : null,
    /^https?:/iu.test(click.image) ? `Image: ${click.image}` : null,
    `From: ${tab.title ? `${tab.title}, ` : ''}${tab.address}`,
  ];

  return `${lines.filter((line) => line !== null).join('\n')}\n\n`;
}

async function browserMenuPng(data: string): Promise<string | null> {
  if (data.startsWith('data:image/png;base64,')) {
    return data.slice('data:image/png;base64,'.length);
  }

  const image = new Image();

  image.src = data;
  await image.decode().catch(() => undefined);

  if (!image.naturalWidth || !image.naturalHeight) {
    return null;
  }

  const canvas = document.createElement('canvas');

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d')?.drawImage(image, 0, 0);

  return canvas.toDataURL('image/png').split(',')[1] ?? null;
}

async function browserMenuRun(
  browserId: string,
  tab: BrowserTypes.BrowserTab,
  click: BrowserTypes.BrowserMenuClick,
  action: string,
  open: (address: string) => void,
) {
  const { tag } = tab;

  if (action.startsWith(BROWSER_MENU_ASK)) {
    browserMenuAsks.get(browserId)?.onAsk(action.slice(BROWSER_MENU_ASK.length), browserMenuAskText(click, tab));

    return;
  }

  if (action === 'open-link' || action === 'open-image') {
    open(action === 'open-link' ? click.link : click.image);
  } else if (action === 'copy-link' || action === 'copy-image-address' || action === 'copy') {
    await browserDo({ do: 'copyText', text: { 'copy-link': click.link, 'copy-image-address': click.image, copy: click.selection }[action] });
  } else if (action === 'cut') {
    await browserDo({ do: 'copyText', text: click.selection });
    tag.executeJavascript('document.execCommand(\'delete\')');
  } else if (action === 'paste') {
    const text = await browserDo({ do: 'readText' });

    if (text) {
      tag.executeJavascript(`document.execCommand('insertText', false, ${JSON.stringify(text)})`);
    }
  } else if (action === 'select-all') {
    tag.executeJavascript('(function () { var field = document.activeElement; if (field && typeof field.select === \'function\') { field.select(); } else { document.execCommand(\'selectAll\'); } })()');
  } else if (action === 'save-image') {
    browserDownloadShow(browserId, { state: 'saving', name: 'the image' });
    const name = await browserDo({ do: 'saveImage', url: click.image });

    browserDownloadShow(browserId, name ? { state: 'saved', name } : { state: 'failed', name: 'The image' });
  } else if (action === 'copy-image') {
    const data = await browserDo({ do: 'fetchImage', url: click.image });
    const png = data ? await browserMenuPng(data) : null;

    if (png) {
      await browserDo({ do: 'copyImage', png });
    }
  } else if (action === 'back') {
    tag.goBack();
  } else if (action === 'forward') {
    tag.goForward();
  } else if (action === 'reload') {
    tag.reload();
  }
}

export async function browserMenuOpen(browserId: string, tab: BrowserTypes.BrowserTab, click: BrowserTypes.BrowserMenuClick, open: (address: string) => void) {
  const items = browserMenuItems(click, browserMenuAsks.get(browserId)?.bots ?? []);
  const action = await browserDo({ do: 'menu', items });

  if (action) {
    await browserMenuRun(browserId, tab, click, action, open);
  }
}
