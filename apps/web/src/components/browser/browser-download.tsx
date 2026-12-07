import { Download, TriangleAlert } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { browserDownloadOf, browserDownloadWatch } from './browser-download.utils';
import styles from './browser-pane.module.css';

interface BrowserDownloadBadgeProps {
  instanceId: string;
}

export function BrowserDownloadBadge({ instanceId }: BrowserDownloadBadgeProps) {
  const download = useSyncExternalStore(browserDownloadWatch, () => browserDownloadOf(instanceId));

  if (!download) {
    return null;
  }

  const text = {
    saving: `Saving ${download.name}…`,
    saved: `Saved ${download.name} in Downloads`,
    failed: `${download.name} did not download`,
  }[download.state];

  return (
    <span
      aria-live="polite"
      className={styles.download}
      data-state={download.state}
      title={text}
    >
      {download.state === 'failed' ? <TriangleAlert size={13} /> : <Download size={13} />}
      <span className={styles.downloadText}>{text}</span>
    </span>
  );
}
