import { BOT_NO_SPACE, BROWSER_PARTITION_PREFIX } from '@miolo/contracts';
import { browserZoomTrack, browserZoomUntrack } from './browser-zoom.utils';
import { BROWSER_AWAY, BROWSER_BLANK, BROWSER_CLOSE_AFTER_MS, BROWSER_HOME, BROWSER_PRELOAD, BROWSER_RENDERER, BROWSER_TAG, BROWSER_WARM_TRIES, BROWSER_WARM_TRY_MS } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

const browserTagWarmed = new Map<string, Promise<void>>();

export function browserTagPartition(instanceId: string): string {
  return `${BROWSER_PARTITION_PREFIX}${instanceId === BOT_NO_SPACE || instanceId.startsWith(`${BOT_NO_SPACE}/`) ? BROWSER_HOME : instanceId}`;
}

export function browserTagMake(instanceId: string): BrowserTypes.BrowserTag {
  // SAFETY: Electrobun's preload defines this element with the methods BrowserTypes.BrowserTag lists; browserIsAvailable checks it first.
  const tag = document.createElement(BROWSER_TAG) as BrowserTypes.BrowserTag;

  if (BROWSER_RENDERER === 'cef') {
    tag.setAttribute('renderer', BROWSER_RENDERER);
  }

  tag.setAttribute('partition', browserTagPartition(instanceId));
  tag.setAttribute('preload', BROWSER_PRELOAD);
  browserZoomTrack(tag, instanceId);

  return tag;
}

export function browserTagDrop(tag: BrowserTypes.BrowserTag, framesLeft = 120) {
  if (tag.isConnected && tag.webviewId === null && framesLeft > 0) {
    requestAnimationFrame(() => browserTagDrop(tag, framesLeft - 1));

    return;
  }

  browserZoomUntrack(tag);

  if (BROWSER_RENDERER !== 'cef' || tag.webviewId === null) {
    tag.remove();

    return;
  }

  window.__electrobunSendToHost?.({ browserClosing: true });
  tag.toggleHidden(true);
  tag.togglePassthrough(true);
  setTimeout(() => tag.remove(), BROWSER_CLOSE_AFTER_MS);
}

function browserTagWarmTry(instanceId: string, triesLeft: number): Promise<void> {
  return new Promise((resolve) => {
    const probe = browserTagMake(instanceId);
    let isEnded = false;

    const browserTagWarmEnd = (isWarm: boolean) => {
      if (isEnded) {
        return;
      }

      isEnded = true;
      clearTimeout(timer);
      browserTagDrop(probe);
      resolve(isWarm || triesLeft <= 1 ? undefined : browserTagWarmTry(instanceId, triesLeft - 1));
    };

    const timer = setTimeout(() => browserTagWarmEnd(false), BROWSER_WARM_TRY_MS);

    probe.setAttribute('html', BROWSER_BLANK);
    probe.setAttribute('passthrough', '');
    Object.assign(probe.style, {
      position: 'fixed',
      display: 'block',
      visibility: 'hidden',
      ...BROWSER_AWAY,
    });
    probe.on('did-navigate', () => browserTagWarmEnd(true));
    document.body.append(probe);
  });
}

export function browserTagWarm(instanceId: string): Promise<void> {
  const partition = browserTagPartition(instanceId);
  const known = browserTagWarmed.get(partition);

  if (known) {
    return known;
  }

  const warming = BROWSER_RENDERER === 'cef' && customElements.get(BROWSER_TAG) !== undefined ? browserTagWarmTry(instanceId, BROWSER_WARM_TRIES) : Promise.resolve();

  browserTagWarmed.set(partition, warming);

  return warming;
}
