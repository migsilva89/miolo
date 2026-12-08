import { browserDownloadDetail } from '../../types/browser.types';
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

export function browserDownloadTrack(tag: BrowserTypes.BrowserTag, instanceId: string) {
  const browserDownloadName = (event: CustomEvent) => {
    const detail = browserDownloadDetail.safeParse(event.detail).data;
    const path = detail?.filename ?? detail?.fileName ?? detail?.suggestedFilename ?? detail?.path ?? '';
    const file = path.split(/[\\/]/u).at(-1) ?? '';

    return file === '' ? 'the file' : file;
  };

  tag.on('download-started', (event) => browserDownloadSet(instanceId, { state: 'saving', name: browserDownloadName(event) }));
  tag.on('download-completed', (event) => browserDownloadShow(instanceId, { state: 'saved', name: browserDownloadName(event) }));
  tag.on('download-failed', (event) => browserDownloadShow(instanceId, { state: 'failed', name: browserDownloadName(event) }));
}
