import { Button } from '@miolo/ui';
import { useState } from 'react';
import { noticePrefsSet, noticeTest } from '../../services/notice/notice.utils';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import type { SystemNotices } from '@miolo/contracts';

const SETTINGS_NOTICE_TEST_MS = 5_000;

const SETTINGS_NOTICE_ROWS = [
  { key: 'on', label: 'Notifications', note: 'Only while Miolo is not the window you are using.' },
  { key: 'questions', label: 'When a bot needs you', note: 'A question or an approval is waiting.' },
  { key: 'finished', label: 'When a bot finishes', note: 'A bot, or one of its routines, finished while Miolo was in the background.' },
  { key: 'sound', label: 'Sound', note: 'Play the system sound when a bot needs you or finishes.' },
] as const;

interface SettingsNoticesProps {
  notices: SystemNotices;
  onChanged: () => Promise<void>;
}

export function SettingsNotices({ notices, onChanged }: SettingsNoticesProps) {
  const [draft, setDraft] = useState(notices);
  const [isTesting, setIsTesting] = useState(false);

  const test = () => {
    setIsTesting(true);
    setTimeout(() => {
      noticeTest();
      setIsTesting(false);
    }, SETTINGS_NOTICE_TEST_MS);
  };

  const change = (next: SystemNotices) => {
    setDraft(next);
    noticePrefsSet(next);
    void rpc.system.notices(next).then(onChanged, () => undefined);
  };

  return (
    <div className={styles.rows}>
      {SETTINGS_NOTICE_ROWS.filter(({ key }) => key === 'on' || draft.on).map(({ key, label, note }) => (
        <div className={styles.rowItem} key={key}>
          <span className={styles.rowText}>
            {label}
            <span>{note}</span>
          </span>
          <input
            aria-checked={draft[key]}
            aria-label={label}
            checked={draft[key]}
            className={styles.toggle}
            role="switch"
            type="checkbox"
            onChange={(event) => change({ ...draft, [key]: event.target.checked })}
          />
        </div>
      ))}
      {draft.on ? (
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Try it
            <span>
              {isTesting
                ? 'Switch to another app now: the test comes in 5 seconds.'
                : 'The system hides notices while Miolo is in front, so the test waits 5 seconds for you to switch apps. If nothing shows, allow Miolo in System Settings › Notifications on macOS, Settings › System › Notifications on Windows.'}
            </span>
          </span>
          <Button
            disabled={isTesting}
            size="sm"
            variant="secondary"
            onClick={test}
          >{isTesting ? 'Waiting…' : 'Send a test'}</Button>
        </div>
      ) : null}
    </div>
  );
}
