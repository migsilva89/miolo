import type { BrowserTag } from '../../types/browser.types';

const browserReadyTags = new WeakSet<BrowserTag>();

export function browserReadyWatch(tag: BrowserTag) {
  tag.addEventListener('dom-ready', () => browserReadyTags.add(tag));
}

export function browserReady(tag: BrowserTag): boolean {
  return tag.isConnected && browserReadyTags.has(tag);
}

export function browserReadyDo(tag: BrowserTag, run: () => void) {
  if (browserReady(tag)) {
    run();

    return;
  }

  tag.addEventListener('dom-ready', run, { once: true });
}
