import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import { panelBotFilesWhen } from '../panel/panel-bot-files.utils';
import own from './settings-modules.module.css';
import storage from './settings-storage.module.css';
import type { TrashItem } from '@miolo/contracts';

interface SettingsSpacesRemovedProps {
  version: number;
  onChanged: () => Promise<void>;
}

export function SettingsSpacesRemoved({ version, onChanged }: SettingsSpacesRemovedProps) {
  const [items, setItems] = useState<TrashItem[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = async () => setItems(await rpc.trash.list());

  useEffect(() => {
    void rpc.trash.list().then(setItems, () => undefined);
  }, [version]);

  const run = async (change: () => Promise<void>, failed: string) => {
    setProblem(null);

    try {
      await change();
      await onChanged();
    } catch {
      setProblem(failed);
    }

    setAsking(null);
    await load();
  };

  if (items.length === 0) {
    return null;
  }

  return (
    <>
      <h3 className={storage.section}>Removed</h3>
      <p className={own.note}>Removed spaces and bots wait here for 30 days, with their chats, memories and keys, then go for good.</p>
      {problem ? <p className={own.problem}>{problem}</p> : null}
      <div className={styles.rows}>
        {items.map((item) => (
          <div className={styles.rowItem} key={item.trashId}>
            <span className={styles.rowText}>
              {item.kind === 'bot' ? `${item.label} (${item.spaceLabel ? `bot of ${item.spaceLabel}` : 'bot without a space'})` : item.label}
              <span>{`Removed ${panelBotFilesWhen(item.removedAt)} from ${item.by} · goes for good ${panelBotFilesWhen(item.expiresAt)}`}</span>
            </span>
            {asking === item.trashId ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setAsking(null)}
                >Keep</Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => void run(async () => rpc.trash.delete({ trashId: item.trashId }), `${item.label} could not be deleted.`)}
                >Delete for good</Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void run(async () => rpc.trash.restore({ trashId: item.trashId }), `${item.label} could not be restored.`)}
                >Restore</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setAsking(item.trashId)}
                >Delete now</Button>
              </>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
