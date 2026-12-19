import { VOICE_TALK } from '@miolo/contracts';
import type * as ChatTypes from '../../types/chat.types';
import type * as ContractsTypes from '@miolo/contracts';

const CHAT_VOICE_TALK_ECHO_SHARE = 0.7;

export function chatVoiceTalkMissing(status: ContractsTypes.VoiceStatus): string | null {
  const { dictation, speech } = status.settings;
  const chatVoiceTalkIsConnected = (id: string) => status.providers.some((provider) => provider.id === id && provider.state === 'connected');
  const chatVoiceTalkIsReady = (id: string) => status.models.some((model) => model.id === id && model.state === 'ready');

  if (!dictation) {
    return 'Choose how to dictate in Settings → Voice first.';
  }

  if (!speech) {
    return 'Choose how replies are read in Settings → Voice first.';
  }

  if (dictation.provider === 'local' ? !chatVoiceTalkIsReady(dictation.model ?? 'parakeet-v3') : !chatVoiceTalkIsConnected(dictation.provider)) {
    return 'Dictation is not ready yet. Finish it in Settings → Voice.';
  }

  if (speech.provider === 'local' ? !chatVoiceTalkIsReady('supertonic') : !chatVoiceTalkIsConnected(speech.provider)) {
    return 'The voice that reads replies is not ready yet. Finish it in Settings → Voice.';
  }

  return null;
}

export function chatVoiceTalkFrame(input: Float32Array, rate: number): string {
  const ratio = rate / VOICE_TALK.rate;
  const samples = new Int16Array(Math.floor(input.length / ratio));

  for (let index = 0; index < samples.length; index += 1) {
    const from = Math.floor(index * ratio);
    const to = Math.max(from + 1, Math.floor((index + 1) * ratio));
    let sum = 0;

    for (let at = from; at < to; at += 1) {
      sum += input[at] ?? 0;
    }

    samples[index] = Math.round(Math.max(-1, Math.min(1, sum / (to - from))) * 32_767);
  }

  const bytes = new Uint8Array(samples.buffer);
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

export function chatVoiceTalkLevel(input: Float32Array): number {
  return Math.min(1, Math.sqrt(input.reduce((sum, value) => sum + value * value, 0) / Math.max(1, input.length)) * 6);
}

export function chatVoiceTalkFloor(chat: ContractsTypes.BotChat | null): number {
  return Math.max(-1, ...(chat?.messages ?? []).map((message) => message.entryId));
}

export function chatVoiceTalkReply(chat: ContractsTypes.BotChat, floor: number): ChatTypes.ChatVoiceTalkReply | null {
  const start = chat.messages.findIndex((message) => message.role === 'user' && message.entryId > floor);

  if (start < 0) {
    return null;
  }

  const after = chat.messages.slice(start + 1);
  const next = after.findIndex((message) => message.role === 'user');

  const committed = (next < 0 ? after : after.slice(0, next))
    .flatMap((message) => message.parts.flatMap((part) => (part.type === 'text' && part.text.trim() ? [part.text.trim()] : [])))
    .join('\n\n');

  const writing = chat.busy && next < 0 ? (chat.writing ?? '').trim() : '';
  const isTail = writing !== '' && chatVoiceTalkFlat(committed).endsWith(chatVoiceTalkFlat(writing));

  return { text: writing && !isTail ? [committed, writing].filter(Boolean).join('\n\n') : committed, isBusy: chat.busy && next < 0 };
}

export function chatVoiceTalkFinished(text: string, isDone: boolean): string {
  if (isDone) {
    return chatVoiceTalkFlat(text);
  }

  const last = [...text.matchAll(/[.!?…:;]["'”’)\]*_]*\s+|\n+/gu)].at(-1);

  return last ? chatVoiceTalkFlat(text.slice(0, last.index + last[0].length)) : '';
}

function chatVoiceTalkFlat(text: string): string {
  return text.replaceAll(/\s+/gu, ' ').trim();
}

export function chatVoiceTalkIsEcho(turn: string, heard: string): boolean {
  const chatVoiceTalkWords = (text: string) => text.toLowerCase().normalize('NFKD').replaceAll(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
  const said = chatVoiceTalkWords(turn);
  const recent = new Set(chatVoiceTalkWords(heard));

  if (said.length < 2 || recent.size === 0) {
    return false;
  }

  return said.filter((word) => recent.has(word)).length / said.length >= CHAT_VOICE_TALK_ECHO_SHARE;
}
