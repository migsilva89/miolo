import { BACKUP_KEEP_MAX } from '@miolo/contracts';
import { Button, Input } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure } from '../../types/settings.types';
import styles from '../dialog/dialog.module.css';
import { panelBotFilesWhen } from '../panel/panel-bot-files.utils';
import own from './settings-modules.module.css';
import { settingsCanPickFolder, settingsPickFolder, settingsSize } from './settings.utils';
import type * as ContractsTypes from '@miolo/contracts';

export function SettingsCopySchedule() {
  const [schedule, setSchedule] = useState<ContractsTypes.BackupSchedule | null>(null);
  const [last, setLast] = useState<ContractsTypes.BackupLast | null>(null);
  const [typed, setTyped] = useState('');
  const [keepTyped, setKeepTyped] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isCopying, setIsCopying] = useState(false);

  useEffect(() => {
    void rpc.backup.state().then((state) => {
      setSchedule(state.schedule);
      setLast(state.last);
      setTyped(state.schedule.folder ?? '');
      setKeepTyped(String(state.schedule.keep));
    }, () => undefined);
  }, []);

  if (!schedule) {
    return null;
  }

  const save = async (next: ContractsTypes.BackupSchedule) => {
    setProblem(null);

    try {
      const state = await rpc.backup.schedule(next);

      setSchedule(state.schedule);
      setTyped(state.schedule.folder ?? '');
      setKeepTyped(String(state.schedule.keep));
    } catch (error) {
      const failure = settingsFailure.safeParse(error);

      setProblem(failure.success ? Object.values(failure.data.data.fields).map((field) => field.message).join(' ') : 'The daily copy could not be saved.');
    }
  };

  const choose = async (turnOn: boolean) => {
    const folder = await settingsPickFolder();

    if (folder) {
      await save({
        ...schedule,
        folder,
        on: turnOn || schedule.on,
      });
    }
  };

  const copyNow = async () => {
    setIsCopying(true);
    setProblem(null);

    try {
      setLast(await rpc.backup.now());
    } catch (error) {
      const failure = settingsFailure.safeParse(error);

      setProblem(failure.success ? Object.values(failure.data.data.fields).map((field) => field.message).join(' ') : 'The copy could not be made.');
    }

    setIsCopying(false);
  };

  const settingsLastLine = (): string => {
    if (last === null) {
      return 'No daily copy yet.';
    }

    return last.isOk ? `${panelBotFilesWhen(last.at)} · ${settingsSize(last.bytes)} · checked` : `Failed ${panelBotFilesWhen(last.at)}: ${last.error ?? 'unknown error'}`;
  };

  return (
    <div className={styles.rows}>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Copy every day
          <span>Into a folder you choose, with no keys. If the computer is asleep or Miolo is closed at that hour, the copy is made when it is back.</span>
        </span>
        <input
          aria-checked={schedule.on}
          aria-label="Copy every day"
          checked={schedule.on}
          className={styles.toggle}
          role="switch"
          type="checkbox"
          onChange={(event) => {
            if (!settingsCanPickFolder()) {
              void save({
                ...schedule,
                folder: typed.trim() || null,
                on: event.target.checked,
              });
            } else if (event.target.checked && schedule.folder === null) {
              void choose(true);
            } else {
              void save({ ...schedule, on: event.target.checked });
            }
          }}
        />
      </div>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Folder
          <span>{schedule.folder ?? 'No folder yet. Choose one on another disk, or one that is sent elsewhere.'}</span>
        </span>
        {settingsCanPickFolder() ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void choose(false)}
          >Choose…</Button>
        ) : (
          <Input
            label="Folder"
            placeholder="/Volumes/Disk/Miolo copies"
            value={typed}
            onBlur={() => void save({ ...schedule, folder: typed.trim() || null })}
            onChange={(event) => setTyped(event.target.value)}
          />
        )}
      </div>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          At
          <span>The hour of the daily copy, on this computer&apos;s clock.</span>
        </span>
        <Input
          label="Hour"
          type="time"
          value={schedule.time}
          onChange={(event) => {
            if (event.target.value) {
              void save({ ...schedule, time: event.target.value });
            }
          }}
        />
      </div>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Keep
          <span>The older daily copies are deleted. Keep the history in the place this folder is sent to.</span>
        </span>
        <Input
          label="Copies"
          max={BACKUP_KEEP_MAX}
          min={1}
          type="number"
          value={keepTyped}
          onBlur={() => {
            const keep = Number(keepTyped);

            if (Number.isInteger(keep) && keep >= 1 && keep <= BACKUP_KEEP_MAX) {
              void save({ ...schedule, keep });
            } else {
              setKeepTyped(String(schedule.keep));
            }
          }}
          onChange={(event) => setKeepTyped(event.target.value)}
        />
      </div>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Last copy
          <span className={last && !last.isOk ? own.problem : undefined}>{settingsLastLine()}</span>
        </span>
        <Button
          disabled={isCopying || schedule.folder === null}
          size="sm"
          variant="secondary"
          onClick={() => void copyNow()}
        >{isCopying ? 'Copying…' : 'Copy now'}</Button>
      </div>
      {problem ? <p className={own.problem}>{problem}</p> : null}
    </div>
  );
}
