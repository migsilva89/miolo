import { useBotSeen } from '../../hooks/use-bot-seen';
import type { BotSummary } from '@miolo/contracts';

interface ChatSeenMarkProps {
  instanceId: string;
  bot: BotSummary;
}

function ChatSeenMark({ instanceId, bot }: ChatSeenMarkProps) {
  useBotSeen(instanceId, bot);

  return null;
}

interface ChatSeenProps {
  instanceId: string;
  bot: BotSummary;
  activeId: number | null;
}

export function ChatSeen({ instanceId, bot, activeId }: ChatSeenProps) {
  const isElsewhere = bot.answeredConversationId !== null && bot.answeredConversationId !== activeId;

  return activeId === null || isElsewhere ? null : <ChatSeenMark bot={bot} instanceId={instanceId} />;
}
