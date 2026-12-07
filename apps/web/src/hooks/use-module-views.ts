import { useSyncExternalStore } from 'react';
import { moduleViewsRead, moduleViewsSubscribe } from '../components/module/module.utils';
import type { ViewRegistry } from '@miolo/module-kit';

export function useModuleViews(): ViewRegistry | null {
  return useSyncExternalStore(moduleViewsSubscribe, moduleViewsRead);
}
