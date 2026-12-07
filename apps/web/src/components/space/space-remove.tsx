import { Button, Input } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../panel/panel-bot-page.module.css';

interface SpaceRemoveProps {
  instanceId: string;
  label: string;
  onRemoved: (removing: Promise<void>) => Promise<void>;
}

export function SpaceRemove({ instanceId, label, onRemoved }: SpaceRemoveProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [typed, setTyped] = useState('');
  const isTyped = typed.trim() === label.trim();

  return (
    <div className={styles.panel}>
      <div className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>Remove this space</span>
          <span className={styles.rowNote}>
            {isAsking ? `Its settings, secrets, bots and chats go to Settings → Spaces → Removed for 30 days. Type "${label}" to remove it.` : 'The module stays installed'}
          </span>
        </span>
        {isAsking ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setIsAsking(false);
              setTyped('');
            }}
          >Keep</Button>
        ) : null}
        <Button
          disabled={isAsking ? !isTyped : false}
          size="sm"
          variant={isAsking ? 'danger' : 'ghost'}
          onClick={() => {
            if (!isAsking) {
              setIsAsking(true);

              return;
            }

            void onRemoved(rpc.instances.remove({ instanceId }));
          }}
        >Remove</Button>
      </div>
      {isAsking ? (
        <div className={styles.row}>
          <Input
            autoComplete="off"
            label="Space name"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
      ) : null}
    </div>
  );
}
