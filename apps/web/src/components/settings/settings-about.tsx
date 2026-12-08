import { Button } from '@miolo/ui';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import { SETTINGS_COFFEE_URL, SETTINGS_GITHUB_URL } from './settings.constants';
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
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Miolo is free, and stays free
          <span>If it saves you time, a coffee keeps the next release coming.</span>
        </span>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void rpc.system.openUrl({ url: SETTINGS_COFFEE_URL }).catch(() => undefined)}
        >Buy me a coffee ☕</Button>
      </div>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Like Miolo?
          <span>A star on GitHub helps other people find it.</span>
        </span>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void rpc.system.openUrl({ url: SETTINGS_GITHUB_URL }).catch(() => undefined)}
        >★ Star on GitHub</Button>
      </div>
    </div>
  );
}
