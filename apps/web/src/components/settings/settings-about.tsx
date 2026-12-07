import styles from '../dialog/dialog.module.css';
import type { SystemInfo } from '@miolo/contracts';

interface SettingsAboutProps {
  info: SystemInfo;
}

export function SettingsAbout({ info }: SettingsAboutProps) {
  return (
    <div className={styles.rows}>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Version
          <span>{info.version}</span>
        </span>
      </div>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Modules installed
          <span>{info.modules.join(', ') || 'None'}</span>
        </span>
      </div>
    </div>
  );
}
