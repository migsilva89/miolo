import { app } from 'electron';
import { existsSync } from 'node:fs';
import { join, parse } from 'node:path';
import { windowDownloadMark } from './window-download-mark';
import type { BrowserTabEvent } from '@miolo/contracts';
import type { Session, WebContents } from 'electron';

// Being written now, so two downloads with one name never share a file.
const windowDownloadNow = new Set<string>();

// The Downloads folder, with " (2)", " (3)"… when the name is taken.
function windowDownloadPath(wanted: string): string {
  const { name, ext } = parse(wanted.replaceAll(/[\\/:*?"<>|]/gu, '_') || 'download');

  for (let count = 1; ; count += 1) {
    const path = join(app.getPath('downloads'), `${name}${count === 1 ? '' : ` (${count})`}${ext}`);

    if (!existsSync(path) && !windowDownloadNow.has(path)) {
      return path;
    }
  }
}

export function windowDownloadWatch(space: Session, tell: (contents: WebContents, tab: BrowserTabEvent['tab']) => void): void {
  space.on('will-download', (_event, item, contents) => {
    const path = windowDownloadPath(item.getFilename());
    const name = parse(path).base;

    item.setSavePath(path);
    windowDownloadNow.add(path);
    tell(contents, {
      do: 'download',
      state: 'saving',
      name,
    });
    item.once('done', (_done, state) => {
      const isSaved = state === 'completed';

      windowDownloadNow.delete(path);
      void (isSaved ? windowDownloadMark(path) : Promise.resolve())
        .catch((error: unknown) => console.error('[window] A download could not be marked as coming from the internet:', error))
        .finally(() => {
          if (!contents.isDestroyed()) {
            tell(contents, {
              do: 'download',
              state: isSaved ? 'saved' : 'failed',
              name,
            });
          }
        });
    });
  });
}
