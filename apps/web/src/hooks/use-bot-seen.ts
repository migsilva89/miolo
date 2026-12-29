import { useEffect, useSyncExternalStore } from 'react';
import { CHAT_SEEN_KEY, chatSeenIsUnread, chatSeenRead } from '../components/chat/chat-seen.utils';
import { botSeenMap } from '../types/bot.types';
import type { BotSummary } from '@miolo/contracts';

const BOT_DONE_KEY = 'miolo.bot.done';

const botSeenListeners = new Set<() => void>();

function botSeenTell() {
  botSeenListeners.forEach((listener) => listener());
}

function botSeenSubscribe(listener: () => void) {
  botSeenListeners.add(listener);

  return () => botSeenListeners.delete(listener);
}

export function useBotSeenUnread(instanceId: string, bot: Pick<BotSummary, 'id' | 'answeredAt'>): boolean {
  return useSyncExternalStore(botSeenSubscribe, () => chatSeenIsUnread(instanceId, bot, chatSeenRead()));
}

export function useBotSeen(instanceId: string, bot: Pick<BotSummary, 'id' | 'answeredAt'>) {
  const key = `${instanceId}/${bot.id}`;

  useEffect(() => {
    localStorage.setItem(CHAT_SEEN_KEY, JSON.stringify({ ...chatSeenRead(), [key]: Date.now() }));
    botSeenTell();
  }, [key, bot.answeredAt]);
}

export function useBotSeenMap(): Record<string, number> {
  const saved = useSyncExternalStore(botSeenSubscribe, () => localStorage.getItem(CHAT_SEEN_KEY) ?? '{}');

  return botSeenMap.parse(JSON.parse(saved));
}

export function useBotSeenMarkDone() {
  return (key: string) => {
    localStorage.setItem(BOT_DONE_KEY, JSON.stringify({ ...chatSeenRead(BOT_DONE_KEY), [key]: Date.now() }));
    botSeenTell();
  };
}

export function useBotSeenDone(key: string): boolean {
  return useSyncExternalStore(botSeenSubscribe, () => (chatSeenRead(BOT_DONE_KEY)[key] ?? 0) > (chatSeenRead()[key] ?? 0));
}
