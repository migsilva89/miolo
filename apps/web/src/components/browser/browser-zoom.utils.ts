import { browserZoomKeyMessage, browserZoomSaved } from '../../types/browser.types';
import { browserSendScript } from './browser-send.utils';
import { BROWSER_ZOOM_AFTER_MS, BROWSER_ZOOM_DEFAULT, BROWSER_ZOOM_KEYS, BROWSER_ZOOM_STEPS } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

const browserZoomTags = new Map<string, Set<BrowserTypes.BrowserTag>>();

const browserZoomHeld = new WeakMap<BrowserTypes.BrowserTag, number>();

const browserZoomListeners = new Set<(instanceId: string) => void>();

function browserZoomKey(instanceId: string): string {
  return `miolo.browser.${instanceId}.zoom`;
}

export function browserZoomOf(instanceId: string): number {
  const saved = browserZoomSaved.safeParse(localStorage.getItem(browserZoomKey(instanceId)) ?? undefined).data;

  return saved !== undefined && BROWSER_ZOOM_STEPS.includes(saved) ? saved : BROWSER_ZOOM_DEFAULT;
}

function browserZoomScript(tag: BrowserTypes.BrowserTag, percent: number): string {
  const zoom = percent === 100 ? '' : String(percent / 100);

  return `document.documentElement.style.zoom = '${zoom}';
    if (!window.__mioloZoomKeys) {
      window.__mioloZoomKeys = true;
      addEventListener('keydown', (event) => {
        if ((event.metaKey || event.ctrlKey) && ${JSON.stringify(BROWSER_ZOOM_KEYS)}.includes(event.key)) {
          event.preventDefault();
          ${browserSendScript(tag)}({ mioloZoomKey: event.key });
        }
      }, true);
    }`;
}

function browserZoomApply(tag: BrowserTypes.BrowserTag, instanceId: string) {
  const browserZoomRun = () => tag.executeJavascript(browserZoomScript(tag, browserZoomHeld.get(tag) ?? browserZoomOf(instanceId)));

  browserZoomRun();

  for (const wait of BROWSER_ZOOM_AFTER_MS) {
    setTimeout(browserZoomRun, wait);
  }
}

export function browserZoomStep(percent: number, by: number): number {
  const index = BROWSER_ZOOM_STEPS.indexOf(percent);
  const from = index === -1 ? BROWSER_ZOOM_STEPS.indexOf(BROWSER_ZOOM_DEFAULT) : index;

  return BROWSER_ZOOM_STEPS[Math.min(Math.max(from + by, 0), BROWSER_ZOOM_STEPS.length - 1)];
}

export function browserZoomSet(instanceId: string, percent: number) {
  localStorage.setItem(browserZoomKey(instanceId), String(percent));

  for (const tag of browserZoomTags.get(instanceId) ?? []) {
    browserZoomApply(tag, instanceId);
  }

  for (const listener of browserZoomListeners) {
    listener(instanceId);
  }
}

export function browserZoomPress(instanceId: string, key: string) {
  browserZoomSet(instanceId, key === '0' ? 100 : browserZoomStep(browserZoomOf(instanceId), key === '-' ? -1 : 1));
}

export function browserZoomTrack(tag: BrowserTypes.BrowserTag, instanceId: string) {
  const tags = browserZoomTags.get(instanceId) ?? new Set();

  tags.add(tag);
  browserZoomTags.set(instanceId, tags);
  tag.on('did-commit-navigation', () => browserZoomApply(tag, instanceId));
  tag.on('host-message', (event) => {
    const key = browserZoomKeyMessage.safeParse(event.detail).data?.mioloZoomKey;

    if (key && BROWSER_ZOOM_KEYS.includes(key)) {
      browserZoomPress(instanceId, key);
    }
  });
}

export function browserZoomUntrack(tag: BrowserTypes.BrowserTag) {
  for (const tags of browserZoomTags.values()) {
    tags.delete(tag);
  }
}

export function browserZoomHold(tag: BrowserTypes.BrowserTag, instanceId: string, percent: number | null) {
  if (percent === null) {
    browserZoomHeld.delete(tag);
  } else {
    browserZoomHeld.set(tag, percent);
  }

  browserZoomApply(tag, instanceId);
}

export function browserZoomForget(instanceId: string) {
  localStorage.removeItem(browserZoomKey(instanceId));
  browserZoomTags.delete(instanceId);
}

export function browserZoomWatch(listener: (instanceId: string) => void): () => void {
  browserZoomListeners.add(listener);

  return () => browserZoomListeners.delete(listener);
}
