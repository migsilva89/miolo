import styles from './chat.module.css';
import type { BotChat, BotMessage } from '@miolo/contracts';

interface ChatSessionEndProps {
  chat: BotChat | null;
  messages: BotMessage[];
}

export function ChatSessionEnd({ chat, messages }: ChatSessionEndProps) {
  const isFresh = (chat?.sessionStart ?? 0) > (messages.at(-1)?.entryId ?? 0);

  return isFresh ? <p className={styles.session}>New session · the bot starts fresh from here</p> : null;
}
