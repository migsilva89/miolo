import { useSyncExternalStore } from 'react';
import { moduleIconsRead, moduleViewsSubscribe } from '../components/module/module.utils';

export function useModuleIcons() {
  return useSyncExternalStore(moduleViewsSubscribe, moduleIconsRead);
}
