import { MessageCircleQuestion } from 'lucide-react';
import styles from './chat.module.css';
import { chatAskingOthers, chatAskingOwn } from './chat.utils';
import type { ChatThreadRef } from '../../types/chat.types';
import type { BotConversation, BotSummary, BotTalk } from '@miolo/contracts';

interface ChatElsewhereProps {
  instanceId: string;
  bot: BotSummary;
  activeId: number | null;
  conversations: BotConversation[];
  talks: BotTalk[];
  hasOthers: boolean;
  onOpen: (thread: ChatThreadRef) => void;
}

export function ChatElsewhere({ instanceId, bot, activeId, conversations, talks, hasOthers, onOpen }: ChatElsewhereProps) {
  const own = chatAskingOwn({
    instanceId,
    bot,
    activeId,
  }, conversations);

  const waiting = hasOthers ? [...own, ...chatAskingOthers({ instanceId, botId: bot.id }, talks)] : own;

  return waiting.map((thread) => (
    <button
      className={styles.elsewhere}
      key={`${thread.instanceId}/${thread.botId}/${thread.conversationId}`}
      type="button"
      onClick={() => onOpen(thread)}
    >
      <MessageCircleQuestion aria-hidden size={14} />
      <span className={styles.queueText}>{thread.botName} asks you in <strong>{thread.name}</strong></span>
      <span className={styles.elsewhereOpen}>Open</span>
    </button>
  ));
}
