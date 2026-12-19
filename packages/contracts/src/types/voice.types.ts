import { z } from 'zod';

export const VOICE_CLOUD_PROVIDERS = ['google', 'openai', 'groq'] as const;

export const VOICE_LOCAL_MODELS = [
  { id: 'parakeet-v3', name: 'Parakeet v3', bytes: 670_478_772, use: 'dictation' },
  { id: 'whisper-turbo', name: 'Whisper turbo', bytes: 1_311_742_559, use: 'dictation' },
  { id: 'supertonic', name: 'Supertonic 3', bytes: 145_295_768, use: 'speech' },
  { id: 'silero-vad', name: 'Silero VAD', bytes: 643_854, use: 'turns' },
] as const;

export const VOICE_SPEECH_PROVIDERS = ['google', 'openai', 'local'] as const;

export const VOICE_SPEECH_VOICES = {
  google: ['Kore', 'Aoede', 'Leda', 'Zephyr', 'Puck', 'Charon', 'Fenrir', 'Orus'],
  openai: ['coral', 'sage', 'shimmer', 'alloy', 'ash', 'echo', 'verse', 'ballad'],
  local: ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'],
} as const;

export const VOICE_SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

export const VOICE_LANGUAGE_IDS = ['auto', 'pt-PT', 'pt-BR', 'en', 'es', 'fr', 'de', 'it'] as const;

export const VOICE_LANGUAGE_LABELS = {
  auto: 'Automatic',
  'pt-PT': 'Portuguese (Portugal)',
  'pt-BR': 'Portuguese (Brazil)',
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
} as const satisfies Record<(typeof VOICE_LANGUAGE_IDS)[number], string>;

export const VOICE_KEY = 'Alt+Space';

export const VOICE_KEYS_TAKEN = ['Meta+Space', 'Ctrl+Space', 'Meta+Alt+Space'] as const;

export const voiceCloudProvider = z.enum(VOICE_CLOUD_PROVIDERS);

export const voiceLanguage = z.enum(VOICE_LANGUAGE_IDS);

export const voiceLocalModel = z.enum(['parakeet-v3', 'whisper-turbo', 'supertonic', 'silero-vad']);

export const voiceDictationModel = z.enum(['parakeet-v3', 'whisper-turbo']);

export const voiceSpeech = z.object({
  provider: z.enum(VOICE_SPEECH_PROVIDERS),
  speed: z.union(VOICE_SPEEDS.map((speed) => z.literal(speed))).default(1),
});

export const voiceDictation = z.object({
  provider: z.enum([...VOICE_CLOUD_PROVIDERS, 'local']),
  model: voiceDictationModel.optional(),
  language: voiceLanguage.default('auto'),
}).refine((dictation) => dictation.provider !== 'local' || dictation.model !== undefined, { message: 'Choose a model.', path: ['model'] });

export const voiceKey = z.string().regex(/^(?:(?:Ctrl|Alt|Shift|Meta)\+)+(?:Space|Key[A-Z]|Digit\d|F\d{1,2}|Backquote|Period|Comma|Slash|Semicolon)$/u);

export const voiceSettings = z.object({
  dictation: voiceDictation.optional(),
  speech: voiceSpeech.optional(),
  key: voiceKey.default(VOICE_KEY),
});

export const voiceKeyInput = z.object({
  key: voiceKey.refine((key) => !VOICE_KEYS_TAKEN.some((taken) => taken === key), 'The system already uses these keys.'),
});

export const voiceProviderState = z.object({
  id: voiceCloudProvider,
  name: z.string(),
  state: z.enum(['connected', 'needs-key']),
});

export const voiceModelState = z.object({
  id: voiceLocalModel,
  name: z.string(),
  bytes: z.number(),
  state: z.enum(['absent', 'downloading', 'ready', 'failed']),
  done: z.number(),
  reason: z.string().nullable(),
});

export const voiceStatus = z.object({
  settings: voiceSettings,
  providers: z.array(voiceProviderState),
  models: z.array(voiceModelState),
});

export const voiceModelInput = z.object({
  model: voiceLocalModel,
});

export const voiceTranscribeInput = z.object({
  audio: z.string().min(1).max(34 * 1024 * 1024).regex(/^[A-Za-z0-9+/]+={0,2}$/u),
});

export const voiceTranscribeResult = z.object({
  text: z.string().nullable(),
  reason: z.string().nullable(),
});

export const VOICE_TALK = {
  rate: 16_000,
  frameBytesMax: 6400,
} as const;

export const voiceTalkTarget = z.object({ sessionId: z.uuid() });

export const voiceTalkOpened = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ready'), sessionId: z.uuid() }),
  z.object({ kind: z.literal('preparing') }),
  z.object({ kind: z.literal('failed'), reason: z.string() }),
]);

export const voiceTalkHearInput = voiceTalkTarget.extend({
  seq: z.number().int().nonnegative(),
  audio: z.string().min(1).max(Math.ceil(VOICE_TALK.frameBytesMax / 3) * 4).regex(/^[A-Za-z0-9+/]+={0,2}$/u),
  playing: z.boolean(),
});

export const voiceTalkDone = z.void();

export const voiceTalkMuteInput = voiceTalkTarget.extend({ muted: z.boolean() });

export const voiceTalkEvent = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('speech-start') }),
  z.object({ kind: z.literal('speech-end') }),
  z.object({ kind: z.literal('turn'), text: z.string() }),
  z.object({ kind: z.literal('failed'), reason: z.string() }),
  z.object({ kind: z.literal('closed') }),
]);

export const voiceSpeakInput = z.object({
  text: z.string().trim().min(1).max(4000),
  voice: z.string().max(64).nullable(),
  language: voiceLanguage.optional(),
});

export const voiceSpeakResult = z.object({
  audio: z.string().nullable(),
  reason: z.string().nullable(),
  speed: z.number().default(1),
});

export const voiceKeySaveInput = z.object({
  provider: voiceCloudProvider,
  key: z.string().trim().min(8).max(400),
});

export const voiceCheckResult = z.object({
  ok: z.boolean(),
  reason: z.string().nullable(),
});

export type VoiceLanguage = z.infer<typeof voiceLanguage>;

export type VoiceCloudProvider = z.infer<typeof voiceCloudProvider>;

export type VoiceLocalModel = z.infer<typeof voiceLocalModel>;

export type VoiceDictationModel = NonNullable<VoiceDictation['model']>;

export type VoiceModelState = z.infer<typeof voiceModelState>;

export type VoiceModelInput = z.infer<typeof voiceModelInput>;

export type VoiceDictation = z.infer<typeof voiceDictation>;

export type VoiceSettings = z.infer<typeof voiceSettings>;

export type VoiceKeyInput = z.infer<typeof voiceKeyInput>;

export type VoiceProviderState = z.infer<typeof voiceProviderState>;

export type VoiceStatus = z.infer<typeof voiceStatus>;

export type VoiceTranscribeInput = z.infer<typeof voiceTranscribeInput>;

export type VoiceTranscribeResult = z.infer<typeof voiceTranscribeResult>;

export type VoiceSpeech = z.infer<typeof voiceSpeech>;

export type VoiceSpeakInput = z.infer<typeof voiceSpeakInput>;

export type VoiceSpeakResult = z.infer<typeof voiceSpeakResult>;

export type VoiceKeySaveInput = z.infer<typeof voiceKeySaveInput>;

export type VoiceCheckResult = z.infer<typeof voiceCheckResult>;

export type VoiceTalkTarget = z.infer<typeof voiceTalkTarget>;

export type VoiceTalkOpened = z.infer<typeof voiceTalkOpened>;

export type VoiceTalkHearInput = z.infer<typeof voiceTalkHearInput>;

export type VoiceTalkMuteInput = z.infer<typeof voiceTalkMuteInput>;

export type VoiceTalkEvent = z.infer<typeof voiceTalkEvent>;
