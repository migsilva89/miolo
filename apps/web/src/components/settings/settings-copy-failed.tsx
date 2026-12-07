import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../home/home-update.module.css';
import { SETTINGS_COPY_CHECK_MS } from './settings.constants';

interface SettingsCopyFailedProps {
  onOpen: () => void;
}

export function SettingsCopyFailed({ onOpen }: SettingsCopyFailedProps) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const settingsCopyRead = () => void rpc.backup.state().then(({ schedule, last }) => {
      setError(schedule.on && last && !last.isOk ? last.error : null);
    }, () => undefined);

    const timer = setInterval(settingsCopyRead, SETTINGS_COPY_CHECK_MS);

    settingsCopyRead();

    return () => clearInterval(timer);
  }, []);

  if (error === null) {
    return null;
  }

  return (
    <button
      aria-label={`The daily copy failed: ${error} Open Storage.`}
      className={styles.update}
      title={error}
      type="button"
      onClick={onOpen}
    >
      <span aria-hidden="true" className={styles.dot} />
      The daily copy failed<span className={styles.action}>Open</span>
    </button>
  );
}
