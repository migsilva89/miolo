import { useBotSeenUnread } from '../../hooks/use-bot-seen';
import styles from './chat.module.css';
import type { BotSummary } from '@miolo/contracts';

interface ChatUnreadProps {
  instanceId: string;
  bot: Pick<BotSummary, 'id' | 'answeredAt' | 'busy'>;
  className?: string;
}

export function ChatUnread({ instanceId, bot, className = styles.unread }: ChatUnreadProps) {
  const isUnread = useBotSeenUnread(instanceId, bot);

  return isUnread && !bot.busy ? <span aria-label="New answer" className={className} /> : null;
}
