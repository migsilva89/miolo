import { BROWSER_DOWNLOAD_SHOWN_MS } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

const browserDownloads = new Map<string, BrowserTypes.BrowserDownload>();

const browserDownloadListeners = new Set<() => void>();

function browserDownloadSet(instanceId: string, download: BrowserTypes.BrowserDownload | null) {
  if (download) {
    browserDownloads.set(instanceId, download);
  } else {
    browserDownloads.delete(instanceId);
  }

  for (const listener of browserDownloadListeners) {
    listener();
  }
}

export function browserDownloadOf(instanceId: string): BrowserTypes.BrowserDownload | null {
  return browserDownloads.get(instanceId) ?? null;
}

export function browserDownloadWatch(listener: () => void): () => void {
  browserDownloadListeners.add(listener);

  return () => browserDownloadListeners.delete(listener);
}

export function browserDownloadShow(instanceId: string, download: BrowserTypes.BrowserDownload) {
  browserDownloadSet(instanceId, download);

  if (download.state === 'saving') {
    return;
  }

  setTimeout(() => {
    if (browserDownloads.get(instanceId) === download) {
      browserDownloadSet(instanceId, null);
    }
  }, BROWSER_DOWNLOAD_SHOWN_MS);
}
