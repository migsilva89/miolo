import styles from './chat.module.css';
import type { BotChat } from '@miolo/contracts';

interface ChatSummaryProps {
  chat: BotChat | null;
}

export function ChatSummary({ chat }: ChatSummaryProps) {
  if (chat?.compacting) {
    return <p className={styles.session}>Summarising earlier messages…</p>;
  }

  return chat?.compactFailure ? <p className={styles.session}>{`The summary failed: ${chat.compactFailure}`}</p> : null;
}
