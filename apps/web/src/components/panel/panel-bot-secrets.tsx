import { Tooltip } from '@miolo/ui';
import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import type { BotSecretSeen } from '@miolo/contracts';

interface PanelBotSecretsProps {
  instanceId: string;
  botId: string;
}

export function PanelBotSecrets({ instanceId, botId }: PanelBotSecretsProps) {
  const [secrets, setSecrets] = useState<BotSecretSeen[] | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;

    void rpc.bots.secrets.list({ instanceId, botId }).then((loaded) => {
      if (alive) {
        setSecrets(loaded);
      }
    }, () => undefined);

    return () => {
      alive = false;
    };
  }, [instanceId, botId, version]);

  return (
    <div className={styles.panel}>
      {secrets?.length === 0 ? <p className={styles.empty}>None yet. The bot asks for one in the chat when it needs it.</p> : null}
      {secrets?.map((secret) => (
        <div className={styles.row} key={`${secret.scope}:${secret.name}`}>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>${secret.name}</span>
            <span className={styles.rowNote}>{secret.hosts.join(', ')} · {secret.scope === 'space' ? 'this space' : 'only this bot'}</span>
          </span>
          {secret.scope === 'bot' ? (
            <Tooltip content="Remove">
              <button
                aria-label={`Remove ${secret.name}`}
                className={styles.small}
                type="button"
                onClick={() => void rpc.bots.secrets.remove({
                  instanceId,
                  botId,
                  name: secret.name,
                }).then(() => setVersion((current) => current + 1))}
              ><Trash2 size={13} /></button>
            </Tooltip>
          ) : null}
        </div>
      ))}
    </div>
  );
}
