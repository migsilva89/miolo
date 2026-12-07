import { Tooltip } from '@miolo/ui';
import { Bot, Clock, Hourglass, KeyRound, MessageCircleQuestion, ShieldQuestion, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import styles from './chat.module.css';
import { chatWaitWhen } from './chat.utils';
import type { BotWait } from '@miolo/contracts';
import type { LucideIcon } from 'lucide-react';

const CHAT_WAIT_ICONS = new Map<BotWait['kind'], LucideIcon>([
  ['question', MessageCircleQuestion],
  ['approval', ShieldQuestion],
  ['secret', KeyRound],
  ['subagent', Bot],
  ['routine', Clock],
]);

const CHAT_WAIT_CANCEL = new Map<BotWait['kind'], string>([
  ['subagent', 'Stop this subagent'],
  ['routine', 'Skip the next run'],
]);

const CHAT_WAIT_TICK_MS = 30_000;

interface ChatWaitsProps {
  botName: string;
  waits: BotWait[];
  onCancel: (waitId: string) => void;
}

export function ChatWaits({ botName, waits, onCancel }: ChatWaitsProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CHAT_WAIT_TICK_MS);

    return () => clearInterval(timer);
  }, []);

  if (waits.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={`${botName} is waiting on`}
      aria-live="polite"
      className={styles.waits}
    >
      <p className={styles.waitsTitle}>Waiting on</p>
      <ol className={styles.queueList}>
        {waits.map((wait) => {
          const Icon = CHAT_WAIT_ICONS.get(wait.kind) ?? Hourglass;
          const cancelLabel = CHAT_WAIT_CANCEL.get(wait.kind) ?? `Cancel: ${botName} carries on without an answer`;

          return (
            <li className={styles.queueItem} key={wait.id}>
              <Icon aria-hidden size={13} />
              <span className={styles.queueText} title={wait.label}>{wait.label}</span>
              <span className={styles.waitWhen}>{chatWaitWhen(wait, now)}</span>
              {wait.canCancel ? (
                <Tooltip content={cancelLabel} side="top">
                  <button
                    aria-label={cancelLabel}
                    className={styles.queueButton}
                    type="button"
                    onClick={() => onCancel(wait.id)}
                  ><X size={13} /></button>
                </Tooltip>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
