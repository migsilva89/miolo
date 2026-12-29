import { botSeenMap } from '../../types/bot.types';
import type { BotSummary } from '@miolo/contracts';

export const CHAT_SEEN_KEY = 'miolo.bot.seen';

export function chatSeenRead(name = CHAT_SEEN_KEY): Record<string, number> {
  return botSeenMap.parse(JSON.parse(localStorage.getItem(name) ?? '{}'));
}

export function chatSeenIsUnread(instanceId: string, bot: Pick<BotSummary, 'id' | 'answeredAt'>, seen: Record<string, number>): boolean {
  return (bot.answeredAt ?? 0) > (seen[`${instanceId}/${bot.id}`] ?? 0);
}
