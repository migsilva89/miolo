import { Tooltip } from '@miolo/ui';
import { Minus, Plus, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './browser-zoom.module.css';
import { browserZoomOf, browserZoomSet, browserZoomStep, browserZoomWatch } from './browser-zoom.utils';
import { BROWSER_ZOOM_TOAST_MS } from './browser.constants';

interface BrowserZoomRowProps {
  instanceId: string;
  zoom: number;
}

export function BrowserZoomRow({ instanceId, zoom }: BrowserZoomRowProps) {
  return (
    <div className={styles.row}>
      <span className={styles.label}>Zoom</span>
      <button
        aria-label="Zoom out"
        className={styles.step}
        type="button"
        onClick={() => browserZoomSet(instanceId, browserZoomStep(zoom, -1))}
      ><Minus size={14} /></button>
      <button
        aria-label={`Zoom ${zoom}%, reset to 100%`}
        className={styles.value}
        title="Reset to 100%"
        type="button"
        onClick={() => browserZoomSet(instanceId, 100)}
      >{zoom}%</button>
      <button
        aria-label="Zoom in"
        className={styles.step}
        type="button"
        onClick={() => browserZoomSet(instanceId, browserZoomStep(zoom, 1))}
      ><Plus size={14} /></button>
    </div>
  );
}

interface BrowserZoomBadgeProps {
  instanceId: string;
  zoom: number;
}

export function BrowserZoomBadge({ instanceId, zoom }: BrowserZoomBadgeProps) {
  if (zoom === 100) {
    return null;
  }

  return (
    <Tooltip content="Zoom: click to reset to 100%" side="bottom">
      <button
        aria-label={`Zoom ${zoom}%, reset to 100%`}
        className={styles.badge}
        type="button"
        onClick={() => browserZoomSet(instanceId, 100)}
      ><ZoomOut size={12} />{zoom}%</button>
    </Tooltip>
  );
}

interface BrowserZoomToastProps {
  instanceId: string;
}

export function BrowserZoomToast({ instanceId }: BrowserZoomToastProps) {
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const stop = browserZoomWatch((changed) => {
      if (changed !== instanceId) {
        return;
      }

      setShown(browserZoomOf(instanceId));
      clearTimeout(timer);
      timer = setTimeout(() => setShown(null), BROWSER_ZOOM_TOAST_MS);
    });

    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [instanceId]);

  if (shown === null) {
    return null;
  }

  return createPortal(<div className={styles.toast}>Zoom {shown}%</div>, document.body);
}
