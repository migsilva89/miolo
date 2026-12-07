import { Tooltip } from '@miolo/ui';
import { ArrowUp, ListOrdered, X } from 'lucide-react';
import styles from './chat.module.css';
import type { BotQueued } from '@miolo/contracts';

interface ChatQueueProps {
  botName: string;
  queued: BotQueued[];
  onQueue: (submissionId: number, action: 'now' | 'remove') => void;
}

export function ChatQueue({ botName, queued, onQueue }: ChatQueueProps) {
  if (queued.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Waiting to be sent"
      aria-live="polite"
      className={styles.queue}
    >
      <ol className={styles.queueList}>
        {queued.map((item) => (
          <li className={styles.queueItem} key={item.id}>
            <ListOrdered aria-hidden size={13} />
            <span className={styles.queueText} title={item.text}>{item.text}</span>
            <Tooltip content={`Send now: stops ${botName} and sends this`} side="top">
              <button
                aria-label="Send now"
                className={styles.queueButton}
                type="button"
                onClick={() => onQueue(item.id, 'now')}
              ><ArrowUp size={13} /></button>
            </Tooltip>
            <Tooltip content="Remove" side="top">
              <button
                aria-label="Remove"
                className={styles.queueButton}
                type="button"
                onClick={() => onQueue(item.id, 'remove')}
              ><X size={13} /></button>
            </Tooltip>
          </li>
        ))}
      </ol>
    </section>
  );
}
