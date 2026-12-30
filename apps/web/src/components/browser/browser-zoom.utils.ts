import { browserZoomSaved } from '../../types/browser.types';
import { browserReadyDo } from './browser-ready.utils';
import { BROWSER_ZOOM_DEFAULT, BROWSER_ZOOM_STEPS } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

const browserZoomTags = new Map<string, Set<BrowserTypes.BrowserTag>>();

const browserZoomListeners = new Set<(instanceId: string) => void>();

function browserZoomKey(instanceId: string): string {
  return `miolo.browser.${instanceId}.zoom`;
}

export function browserZoomOf(instanceId: string): number {
  const saved = browserZoomSaved.safeParse(localStorage.getItem(browserZoomKey(instanceId)) ?? undefined).data;

  return saved !== undefined && BROWSER_ZOOM_STEPS.includes(saved) ? saved : BROWSER_ZOOM_DEFAULT;
}

export function browserZoomStep(percent: number, by: number): number {
  const index = BROWSER_ZOOM_STEPS.indexOf(percent);
  const from = index === -1 ? BROWSER_ZOOM_STEPS.indexOf(BROWSER_ZOOM_DEFAULT) : index;

  return BROWSER_ZOOM_STEPS[Math.min(Math.max(from + by, 0), BROWSER_ZOOM_STEPS.length - 1)];
}

export function browserZoomSet(instanceId: string, percent: number) {
  localStorage.setItem(browserZoomKey(instanceId), String(percent));

  for (const tag of browserZoomTags.get(instanceId) ?? []) {
    browserReadyDo(tag, () => tag.setZoomFactor(percent / 100));
  }

  for (const listener of browserZoomListeners) {
    listener(instanceId);
  }
}

export function browserZoomPress(instanceId: string, key: string) {
  browserZoomSet(instanceId, key === '0' ? 100 : browserZoomStep(browserZoomOf(instanceId), key === '-' ? -1 : 1));
}

export function browserZoomTrack(tag: BrowserTypes.BrowserTag, instanceId: string) {
  browserZoomTags.set(instanceId, (browserZoomTags.get(instanceId) ?? new Set()).add(tag));
}

export function browserZoomUntrack(tag: BrowserTypes.BrowserTag) {
  for (const tags of browserZoomTags.values()) {
    tags.delete(tag);
  }
}

export function browserZoomForget(instanceId: string) {
  localStorage.removeItem(browserZoomKey(instanceId));
  browserZoomTags.delete(instanceId);
}

export function browserZoomWatch(listener: (instanceId: string) => void): () => void {
  browserZoomListeners.add(listener);

  return () => browserZoomListeners.delete(listener);
}
