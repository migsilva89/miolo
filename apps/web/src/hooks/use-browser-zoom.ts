import { useEffect, useSyncExternalStore } from 'react';
import { browserZoomOf, browserZoomPress, browserZoomWatch } from '../components/browser/browser-zoom.utils';
import { BROWSER_ZOOM_KEYS } from '../components/browser/browser.constants';

export function useBrowserZoom(instanceId: string, isOn: boolean) {
  const zoom = useSyncExternalStore(browserZoomWatch, () => browserZoomOf(instanceId));

  useEffect(() => {
    if (!isOn) {
      return undefined;
    }

    const browserZoomKeys = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !BROWSER_ZOOM_KEYS.includes(event.key)) {
        return;
      }

      event.preventDefault();
      browserZoomPress(instanceId, event.key);
    };

    window.addEventListener('keydown', browserZoomKeys);

    return () => window.removeEventListener('keydown', browserZoomKeys);
  }, [instanceId, isOn]);

  return zoom;
}
