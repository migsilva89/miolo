import { Tooltip } from '@miolo/ui';
import { Square, Terminal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './chat.module.css';
import type { BotChat } from '@miolo/contracts';

const CHAT_BACKGROUND_TICK_MS = 30_000;

interface ChatBackgroundProps {
  botName: string;
  target: { instanceId: string; botId: string; conversationId?: number };
  chat: BotChat | null | undefined;
}

export function ChatBackground({ botName, target, chat }: ChatBackgroundProps) {
  const [now, setNow] = useState(() => Date.now());
  const running = chat?.background ?? [];

  const chatBackgroundFor = (startedAt: number) => {
    const minutes = Math.floor((now - startedAt) / 60_000);

    return minutes < 1 ? 'just now' : `${minutes} min`;
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CHAT_BACKGROUND_TICK_MS);

    return () => clearInterval(timer);
  }, []);

  if (running.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={`${botName} is running in the background`}
      aria-live="polite"
      className={styles.waits}
    >
      <p className={styles.waitsTitle}>Running</p>
      <ol className={styles.queueList}>
        {running.map((command) => (
          <li className={styles.queueItem} key={command.id}>
            <Terminal aria-hidden size={13} />
            <span className={styles.queueText} title={command.command}>{command.command}</span>
            <span className={styles.waitWhen}>{chatBackgroundFor(command.startedAt)}</span>
            <Tooltip content={`Stop it; ${botName} is told`} side="top">
              <button
                aria-label={`Stop ${command.command}`}
                className={styles.queueButton}
                type="button"
                onClick={() => void rpc.bots.backgroundStop({ ...target, id: command.id })}
              ><Square size={11} /></button>
            </Tooltip>
          </li>
        ))}
      </ol>
    </section>
  );
}
