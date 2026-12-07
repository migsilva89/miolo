import { rpc } from '../rpc/rpc.client';
import { BUBBLE_LINE, BUBBLE_SHOWN_MS } from './bubble.constants';
import type { HomeBotBubble } from '../../types/home.types';
import type { BotSummary } from '@miolo/contracts';

const bubbleDone = new Map<string, HomeBotBubble>();

const bubbleBusy = new Map<string, boolean>();

const bubbleListeners = new Set<() => void>();

function bubbleChanged() {
  for (const listener of bubbleListeners) {
    listener();
  }
}

export function bubbleWatch(listener: () => void): () => void {
  bubbleListeners.add(listener);

  return () => bubbleListeners.delete(listener);
}

export function bubbleSnapshot(): string {
  return [...bubbleDone].map(([key, bubble]) => `${key}:${bubble.text}`).join('\n');
}

export function bubbleOf(instanceId: string, bot: BotSummary): HomeBotBubble | undefined {
  return bot.asking ? { kind: 'ask', text: 'Needs you' } : bubbleDone.get(`${instanceId}/${bot.id}`);
}

export function bubbleClear(key: string) {
  if (bubbleDone.delete(key)) {
    bubbleChanged();
  }
}

export function bubbleBots(instanceId: string, bots: BotSummary[]) {
  const finished = bots.flatMap((bot) => {
    const key = `${instanceId}/${bot.id}`;
    const wasBusy = bubbleBusy.get(key) ?? false;

    bubbleBusy.set(key, bot.busy);

    return wasBusy && !bot.busy && !bot.asking ? [{ key, botId: bot.id }] : [];
  });

  if (finished.length === 0) {
    return;
  }

  void rpc.bots.overview().then(({ bots: overview }) => {
    for (const { key, botId } of finished) {
      const line = overview.find((entry) => entry.instanceId === instanceId && entry.botId === botId)?.lastLine ?? 'Done';
      const bubble: HomeBotBubble = { kind: 'done', text: line.length > BUBBLE_LINE ? `${line.slice(0, BUBBLE_LINE).trimEnd()}…` : line };

      bubbleDone.set(key, bubble);
      bubbleChanged();
      setTimeout(() => {
        if (bubbleDone.get(key) === bubble) {
          bubbleClear(key);
        }
      }, BUBBLE_SHOWN_MS);
    }
  }, () => undefined);
}
