import { useEffect, useSyncExternalStore } from 'react';
import { botSeenMap } from '../types/bot.types';
import type { BotSummary } from '@miolo/contracts';

const BOT_SEEN_KEY = 'miolo.bot.seen';

const BOT_DONE_KEY = 'miolo.bot.done';

const botSeenListeners = new Set<() => void>();

function botSeenRead(name = BOT_SEEN_KEY): Record<string, number> {
  return botSeenMap.parse(JSON.parse(localStorage.getItem(name) ?? '{}'));
}

function botSeenTell() {
  botSeenListeners.forEach((listener) => listener());
}

function botSeenSubscribe(listener: () => void) {
  botSeenListeners.add(listener);

  return () => botSeenListeners.delete(listener);
}

export function useBotSeenUnread(instanceId: string, bot: Pick<BotSummary, 'id' | 'answeredAt'>): boolean {
  return useSyncExternalStore(botSeenSubscribe, () => (bot.answeredAt ?? 0) > (botSeenRead()[`${instanceId}/${bot.id}`] ?? 0));
}

export function useBotSeen(instanceId: string, bot: Pick<BotSummary, 'id' | 'answeredAt'>) {
  const key = `${instanceId}/${bot.id}`;

  useEffect(() => {
    localStorage.setItem(BOT_SEEN_KEY, JSON.stringify({ ...botSeenRead(), [key]: Date.now() }));
    botSeenTell();
  }, [key, bot.answeredAt]);
}

export function useBotSeenMap(): Record<string, number> {
  const saved = useSyncExternalStore(botSeenSubscribe, () => localStorage.getItem(BOT_SEEN_KEY) ?? '{}');

  return botSeenMap.parse(JSON.parse(saved));
}

export function useBotSeenMarkDone() {
  return (key: string) => {
    localStorage.setItem(BOT_DONE_KEY, JSON.stringify({ ...botSeenRead(BOT_DONE_KEY), [key]: Date.now() }));
    botSeenTell();
  };
}

export function useBotSeenDone(key: string): boolean {
  return useSyncExternalStore(botSeenSubscribe, () => (botSeenRead(BOT_DONE_KEY)[key] ?? 0) > (botSeenRead()[key] ?? 0));
}
