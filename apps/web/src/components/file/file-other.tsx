import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../media/media.module.css';

interface FileOtherProps {
  name: string;
  detail: string;
  url?: string | null;
}

export function FileOther({ name, detail, url = null }: FileOtherProps) {
  const [failure, setFailure] = useState<string | null>(null);
  const isMac = document.documentElement.dataset.platform === 'mac';

  const open = (show: boolean) => {
    if (!url) {
      return;
    }

    setFailure(null);
    rpc.system.openFile({ url, show }).catch(() => setFailure('Miolo could not open this file.'));
  };

  return (
    <div className={styles.other}>
      <p className={styles.otherTitle}>{name}</p>
      <p className={styles.muted}>{detail}</p>
      {url ? (
        <div className={styles.otherActions}>
          <button
            className={styles.button}
            type="button"
            onClick={() => open(true)}
          >
            {isMac ? 'Show in Finder' : 'Show in Explorer'}
          </button>
          <button
            className={styles.button}
            type="button"
            onClick={() => open(false)}
          >
            Open with the system app
          </button>
        </div>
      ) : null}
      {failure ? <p className={styles.muted}>{failure}</p> : null}
    </div>
  );
}
