import { Button, Input } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import { panelBotFilesWhen } from '../panel/panel-bot-files.utils';
import { SettingsCopyMake } from './settings-copy-make';
import { SettingsCopyOpen } from './settings-copy-open';
import { SettingsCopySchedule } from './settings-copy-schedule';
import own from './settings-modules.module.css';
import storage from './settings-storage.module.css';
import { settingsCanPickFolder, settingsPickFolder } from './settings.utils';
import type * as ContractsTypes from '@miolo/contracts';

export function SettingsCopies() {
  const [restored, setRestored] = useState<ContractsTypes.BackupRestored | null>(null);
  const [preview, setPreview] = useState<ContractsTypes.BackupPreview | null>(null);
  const [openTyped, setOpenTyped] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [isMaking, setIsMaking] = useState(false);

  useEffect(() => {
    void rpc.backup.state().then((state) => setRestored(state.restored), () => undefined);
  }, []);

  const look = async (folder: string | null) => {
    if (folder) {
      setPreview(await rpc.backup.preview({ folder }));
    }
  };

  return (
    <>
      <h3 className={storage.section}>Copies</h3>
      <p className={own.note}>
        A copy holds every space, bot, chat and memory. Keep one on another disk or in iCloud Drive, OneDrive or Dropbox, and open it
        to bring everything back, here or on a new computer.
      </p>
      <SettingsCopySchedule />
      {note ? <p className={own.note}>{note}</p> : null}
      {restored?.error ? <p className={own.problem}>{`The copy could not be opened: ${restored.error}`}</p> : null}
      {restored && !restored.error ? (
        <p className={own.note}>
          {`Opened ${restored.from} ${panelBotFilesWhen(restored.at)}. The data from before is kept in ${restored.before ?? 'its old folder'}. `}
          Sign in again to sites inside each space&apos;s browser, and give any key a space asks for.
        </p>
      ) : null}
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Make a copy
            <span>Into a folder you choose. Add a phrase to carry the keys too, to move to another computer.</span>
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsMaking(true)}
          >Make a copy…</Button>
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Open a copy
            <span>Bring back a copy. What is here now is copied first.</span>
          </span>
          {settingsCanPickFolder() ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void settingsPickFolder().then(look)}
            >Open a copy…</Button>
          ) : (
            <Input
              label="Copy folder"
              placeholder="/Volumes/Disk/Miolo 2026-11-30 14.02"
              value={openTyped}
              onChange={(event) => setOpenTyped(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  void look(openTyped.trim());
                }
              }}
            />
          )}
        </div>
      </div>
      {isMaking ? (
        <SettingsCopyMake
          onClose={() => setIsMaking(false)}
          onDone={(said) => {
            setIsMaking(false);
            setNote(said);
          }}
        />
      ) : null}
      {preview ? (
        <SettingsCopyOpen
          preview={preview}
          onClose={() => setPreview(null)}
          onRestarting={(said) => {
            setPreview(null);
            setNote(said);
          }}
        />
      ) : null}
    </>
  );
}
