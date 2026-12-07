import { lazy } from 'react';
import { PAGE_RELOAD_GAP_MS, PAGE_RELOADED_KEY } from './page.constants';
import type { ComponentType } from 'react';

export function pageLazy<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  return lazy(async () => {
    try {
      return { default: await load() };
    } catch (error) {
      const last = Number(sessionStorage.getItem(PAGE_RELOADED_KEY) ?? 0);

      if (Date.now() - last < PAGE_RELOAD_GAP_MS) {
        throw error;
      }

      sessionStorage.setItem(PAGE_RELOADED_KEY, String(Date.now()));
      location.reload();

      return { default: () => null };
    }
  });
}
