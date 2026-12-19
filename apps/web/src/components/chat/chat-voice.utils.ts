import { VOICE_LANGUAGE_IDS, voiceDictationModel } from '@miolo/contracts';
import { rpc } from '../../services/rpc/rpc.client';
import type { ChatVoiceDictationState } from '../../types/chat.types';
import type * as ContractsTypes from '@miolo/contracts';

export const CHAT_VOICE_KEY_LINKS = {
  google: { label: 'Create a free key in Google AI Studio', url: 'https://aistudio.google.com/apikey' },
  openai: { label: 'Create a key on the OpenAI platform', url: 'https://platform.openai.com/api-keys' },
  groq: { label: 'Create a free key on GroqCloud', url: 'https://console.groq.com/keys' },
} as const;

export const CHAT_VOICE_NOTES = {
  google: 'Fast, nothing to download. Follows the language and spelling you choose. The audio goes to Google.',
  openai: 'Accurate in many languages. The audio goes to OpenAI.',
  groq: 'Very fast Whisper. The audio goes to Groq.',
} as const;

export async function chatVoiceConnect(provider: ContractsTypes.VoiceCloudProvider, key: string): Promise<string | null> {
  const saved = await rpc.voice.saveKey({ provider, key });

  return saved.ok ? null : saved.reason ?? 'The key was not saved. Try again.';
}

export function chatVoiceLanguage(): ContractsTypes.VoiceLanguage {
  const spoken = navigator.language;

  return VOICE_LANGUAGE_IDS.find((id) => id === spoken) ?? VOICE_LANGUAGE_IDS.find((id) => id === spoken.slice(0, 2)) ?? 'auto';
}

export function chatVoiceInsert(field: HTMLTextAreaElement, text: string) {
  const { value, selectionStart, selectionEnd } = field;
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);
  const spaced = `${before && !/\s$/u.test(before) ? ' ' : ''}${text}${after && !/^\s/u.test(after) ? ' ' : ''}`;

  return { value: `${before}${spaced}${after}`, caret: selectionStart + spaced.length };
}

const CHAT_VOICE_MODIFIERS = ['Ctrl', 'Alt', 'Shift', 'Meta'] as const;

const CHAT_VOICE_MAC_SIGNS = {
  Ctrl: '⌃',
  Alt: '⌥',
  Shift: '⇧',
  Meta: '⌘',
} as const;

const CHAT_VOICE_PC_NAMES = {
  Ctrl: 'Ctrl',
  Alt: 'Alt',
  Shift: 'Shift',
  Meta: 'Win',
} as const;

export function chatVoiceKeyLabel(key: string): string {
  const isMac = navigator.userAgent.includes('Mac');
  const parts = key.split('+');
  const main = (parts.at(-1) ?? '').replace(/^Key|^Digit/u, '');
  const mods = CHAT_VOICE_MODIFIERS.filter((modifier) => parts.includes(modifier));

  return isMac ? `${mods.map((modifier) => CHAT_VOICE_MAC_SIGNS[modifier]).join('')} ${main}` : [...mods.map((modifier) => CHAT_VOICE_PC_NAMES[modifier]), main].join(' + ');
}

export function chatVoiceKeyOf(event: KeyboardEvent | React.KeyboardEvent): string | null {
  const held = [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift', event.metaKey && 'Meta'].filter(Boolean);
  const isModifier = ['Control', 'Alt', 'Shift', 'Meta'].includes(event.key);

  return held.length === 0 || isModifier ? null : [...held, event.code].join('+');
}

export function chatVoiceMegabytes(bytes: number): string {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`;
}

export function chatVoiceClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function chatVoiceDictationModels(models: ContractsTypes.VoiceModelState[]): ChatVoiceDictationState[] {
  return models.filter((model): model is ChatVoiceDictationState => voiceDictationModel.safeParse(model.id).success);
}
