import { browserDo } from './browser-do.utils';
import { browserTagId } from './browser-tag.utils';
import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserMenuItem } from '@miolo/contracts';

const browserMenuAsks = new Map<string, BrowserTypes.BrowserMenuAsk>();

const BROWSER_MENU_ASK = 'ask:';

const BROWSER_MENU_SPELL = 'spell:';

const BROWSER_MENU_IMAGE: BrowserMenuItem[] = [
  { label: 'Open image in new tab', action: 'open-image' },
  { label: 'Save image', action: 'save-image' },
  { label: 'Copy image', action: 'copy-image' },
  { label: 'Copy image address', action: 'copy-image-address' },
];

function browserMenuText(click: BrowserTypes.BrowserMenuClick): BrowserMenuItem[] {
  const isSelected = click.selectionText !== '';

  return [
    ...click.isEditable && isSelected ? [{ label: 'Cut', action: 'cut' }] : [],
    ...isSelected ? [{ label: 'Copy', action: 'copy' }] : [],
    ...click.isEditable ? [{ label: 'Paste', action: 'paste' }, { label: 'Select all', action: 'select-all' }] : [],
  ];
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
  const isLink = /^https?:/iu.test(click.linkURL);
  const isImage = click.mediaType === 'image' && /^https?:/iu.test(click.srcURL);

  const groups: BrowserMenuItem[][] = [
    click.dictionarySuggestions.map((word) => ({ label: word, action: `${BROWSER_MENU_SPELL}${word}` })),
    isLink ? [{ label: 'Open link in new tab', action: 'open-link' }, { label: 'Copy link address', action: 'copy-link' }] : [],
    isImage ? BROWSER_MENU_IMAGE : [],
    browserMenuText(click),
    (isLink || isImage || click.selectionText.trim()) && bots.length > 0
      ? [{ label: 'Ask a bot', submenu: bots.map((bot) => ({ label: bot.name, action: `${BROWSER_MENU_ASK}${bot.id}` })) }]
      : [],
    [{ label: 'Back', action: 'back' }, { label: 'Forward', action: 'forward' }, { label: 'Reload', action: 'reload' }],
  ];

  return groups.filter((group) => group.length > 0).flatMap((group, index) => (index === 0 ? group : [{ separator: true as const }, ...group]));
}

function browserMenuAskText(click: BrowserTypes.BrowserMenuClick, tab: BrowserTypes.BrowserTab): string {
  const selection = click.selectionText.trim();

  const lines = [
    selection ? selection.split('\n').map((line) => `> ${line}`).join('\n') : null,
    /^https?:/iu.test(click.linkURL) ? `Link: ${click.linkURL}` : null,
    click.mediaType === 'image' && /^https?:/iu.test(click.srcURL) ? `Image: ${click.srcURL}` : null,
    `From: ${tab.title ? `${tab.title}, ` : ''}${tab.address}`,
  ];

  return `${lines.filter((line) => line !== null).join('\n')}\n\n`;
}

export async function browserMenuOpen(browserId: string, tab: BrowserTypes.BrowserTab, click: BrowserTypes.BrowserMenuClick, open: (address: string) => void) {
  const { tag } = tab;
  const webviewId = browserTagId(tag);
  const action = await browserDo({ do: 'menu', items: browserMenuItems(click, browserMenuAsks.get(browserId)?.bots ?? []) });

  if (!action || webviewId === null || !tag.isConnected) {
    return;
  }

  if (action.startsWith(BROWSER_MENU_ASK)) {
    browserMenuAsks.get(browserId)?.onAsk(action.slice(BROWSER_MENU_ASK.length), browserMenuAskText(click, tab));

    return;
  }

  if (action.startsWith(BROWSER_MENU_SPELL)) {
    tag.replaceMisspelling(action.slice(BROWSER_MENU_SPELL.length));

    return;
  }

  const run = new Map<string, () => void>([
    ['open-link', () => open(click.linkURL)],
    ['open-image', () => open(click.srcURL)],
    ['copy-link', () => void browserDo({ do: 'copyText', text: click.linkURL })],
    ['copy-image-address', () => void browserDo({ do: 'copyText', text: click.srcURL })],
    ['copy-image', () => void browserDo({
      do: 'copyImage',
      webviewId,
      x: click.x,
      y: click.y,
    })],
    ['save-image', () => tag.downloadURL(click.srcURL)],
    ['copy', () => tag.copy()],
    ['cut', () => tag.cut()],
    ['paste', () => tag.paste()],
    ['select-all', () => tag.selectAll()],
    ['back', () => tag.goBack()],
    ['forward', () => tag.goForward()],
    ['reload', () => tag.reload()],
  ]);

  run.get(action)?.();
}
