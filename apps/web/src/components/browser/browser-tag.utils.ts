import { BOT_NO_SPACE, BROWSER_PARTITION_PREFIX } from '@miolo/contracts';
import { browserReady, browserReadyDo, browserReadyWatch } from './browser-ready.utils';
import styles from './browser-tag.module.css';
import { browserZoomOf, browserZoomTrack, browserZoomUntrack } from './browser-zoom.utils';
import { BROWSER_BLANK, BROWSER_DESK, BROWSER_HOME } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

export function browserTagPartition(instanceId: string): string {
  return `${BROWSER_PARTITION_PREFIX}${instanceId === BOT_NO_SPACE || instanceId.startsWith(`${BOT_NO_SPACE}/`) ? BROWSER_HOME : instanceId}`;
}

export function browserTagMake(instanceId: string, address: string): BrowserTypes.BrowserTag {
  // SAFETY: Electron defines <webview> in Miolo's window with the methods BrowserTypes.BrowserTag lists; browserIsAvailable checks for that window first.
  const tag = document.createElement('webview') as BrowserTypes.BrowserTag;

  tag.className = styles.tag;
  tag.setAttribute('partition', browserTagPartition(instanceId));
  tag.setAttribute('allowpopups', '');
  tag.setAttribute('src', address || BROWSER_BLANK);
  tag.toggleAttribute('data-blank', !address);
  browserReadyWatch(tag);
  browserZoomTrack(tag, instanceId);

  const browserTagZoom = () => tag.setZoomFactor(browserZoomOf(instanceId) / 100);

  browserReadyDo(tag, browserTagZoom);
  tag.addEventListener('load-commit', () => {
    if (browserReady(tag)) {
      browserTagZoom();
    }
  });

  for (const event of ['focusin', 'focusout', 'pointerdown'] as const) {
    tag.addEventListener(event, (moved) => moved.stopPropagation());
  }

  return tag;
}

export function browserTagId(tag: BrowserTypes.BrowserTag): number | null {
  return browserReady(tag) ? tag.getWebContentsId() : null;
}

export function browserTagDrop(tag: BrowserTypes.BrowserTag) {
  browserZoomUntrack(tag);
  tag.remove();
}

export function browserTagLoad(tag: BrowserTypes.BrowserTag, address: string) {
  tag.removeAttribute('data-blank');
  tag.setAttribute('src', address);
}

function browserTagPlace(tag: BrowserTypes.BrowserTag, place: 'shown' | 'away' | 'staged') {
  if (tag.dataset.place !== place) {
    tag.dataset.place = place;
  }
}

function browserTagDesk(tag: BrowserTypes.BrowserTag) {
  Object.assign(tag.style, {
    left: '0',
    top: '0',
    width: `${BROWSER_DESK.width}px`,
    height: `${BROWSER_DESK.height}px`,
    transform: '',
    clipPath: '',
  });
}

export function browserTagHide(tag: BrowserTypes.BrowserTag, isStaged: boolean) {
  if (isStaged) {
    browserTagDesk(tag);
  }

  browserTagPlace(tag, isStaged ? 'staged' : 'away');
}

export function browserTagShow(tag: BrowserTypes.BrowserTag, slot: HTMLElement, isSmall: boolean) {
  const rect = slot.getBoundingClientRect();
  const scale = isSmall ? rect.width / BROWSER_DESK.width : 1;
  const frame = slot.closest('[role="dialog"]');
  const around = frame?.getBoundingClientRect() ?? rect;
  const radius = frame ? getComputedStyle(frame).borderRadius : '0';
  const cut = [around.top - rect.top, rect.right - around.right, rect.bottom - around.bottom, around.left - rect.left].map((edge) => `${edge / scale}px`).join(' ');

  const style = {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width / scale}px`,
    height: `${rect.height / scale}px`,
    transform: isSmall ? `scale(${scale})` : '',
    clipPath: isSmall ? '' : `inset(${cut} round ${radius})`,
  };

  Object.assign(tag.style, style);
  tag.toggleAttribute('data-still', isSmall || slot.closest('[data-resizing]') !== null);
  browserTagPlace(tag, 'shown');
}
