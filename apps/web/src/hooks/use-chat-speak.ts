import { useEffect, useEffectEvent, useRef } from 'react';
import { useVoiceSpeak } from './use-voice-speak';
import type { BotMessage, BotSummary } from '@miolo/contracts';

interface UseChatSpeakParams {
  bot: BotSummary;
  messages: BotMessage[];
  isBusy: boolean;
  openedAt: number;
  isShown: boolean;
  isTalking: boolean;
}

export function useChatSpeak({ bot, messages, isBusy, openedAt, isShown, isTalking }: UseChatSpeakParams) {
  const { speak, stop } = useVoiceSpeak();
  const spoken = useRef<string | null>(null);
  const last = messages.at(-1);
  const lastId = last?.role === 'assistant' && last.at >= openedAt ? last.id : null;
  const text = last?.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n\n') ?? '';

  const readyId = bot.voice.speaks && isShown && !isBusy && text.trim() !== '' ? lastId : null;

  const chatSpeakReady = useEffectEvent((id: string | null) => {
    if (id === null || spoken.current === id) {
      return;
    }

    spoken.current = id;

    if (!isTalking) {
      speak(id, text, bot.voice.id);
    }
  });

  useEffect(() => {
    chatSpeakReady(readyId);
  }, [readyId]);

  return { stopReading: stop };
}
