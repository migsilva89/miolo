import { useSyncExternalStore } from 'react';
import { browserTabFind } from '../components/browser/browser.utils';
import type * as BrowserTypes from '../types/browser.types';

export function useBrowserLogin(tabId: string | null): BrowserTypes.BrowserTab | null {
  const found = tabId ? browserTabFind(tabId) : null;

  useSyncExternalStore(
    (onChange) => {
      found?.entry.listeners.add(onChange);

      return () => found?.entry.listeners.delete(onChange);
    },
    () => found?.entry.version ?? 0,
  );

  return found?.tab.login?.kind === 'fill' ? found.tab : null;
}
