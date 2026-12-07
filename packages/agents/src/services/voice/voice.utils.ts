import { match } from 'ts-pattern';
import { voiceGeminiResponse, voiceGeminiSpeech, voiceWhisperResponse } from '../../types/voice.types';
import {
  VOICE_ACCENTS,
  VOICE_CHECK_TIMEOUT_MS,
  VOICE_GEMINI,
  VOICE_GEMINI_SPEECH,
  VOICE_GROQ,
  VOICE_LANGUAGE_HINTS,
  VOICE_OPENAI,
  VOICE_OPENAI_SPEECH,
  VOICE_PROVIDER_NAMES,
  VOICE_SPEECH_RATE,
  VOICE_TIMEOUT_MS,
  VOICE_TRANSCRIBE_PROMPT,
  VOICE_WHISPER_PROMPTS,
} from './voice.constants';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function voiceKeyOf(deps: VoiceTypes.VoiceServiceParams, provider: ContractsTypes.VoiceCloudProvider): Promise<VoiceTypes.VoiceKeyed | null> {
  const key = await deps.keys.get(provider);

  return key ? { provider, key } : null;
}

export async function voiceCloudTranscribe(keyed: VoiceTypes.VoiceKeyed, recording: VoiceTypes.VoiceRecording): Promise<VoiceTypes.VoiceTry> {
  const name = VOICE_PROVIDER_NAMES[keyed.provider];

  try {
    const response = await match(keyed.provider)
      .with('google', async () => voiceGeminiTranscribe(keyed.key, recording))
      .with('openai', async () => voiceWhisperTranscribe(VOICE_OPENAI, keyed.key, recording))
      .with('groq', async () => voiceWhisperTranscribe(VOICE_GROQ, keyed.key, recording))
      .exhaustive();

    return response;
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';

    return { kind: 'failed', reason: timedOut ? `${name} took too long to answer.` : `${name} could not be reached.` };
  }
}

export async function voiceCloudCheck(keyed: VoiceTypes.VoiceKeyed): Promise<string | null> {
  const name = VOICE_PROVIDER_NAMES[keyed.provider];

  const request = match(keyed.provider)
    .with('google', () => new Request(`${VOICE_GEMINI.url}?pageSize=1`, { headers: { 'x-goog-api-key': keyed.key } }))
    .with('openai', () => new Request(`${VOICE_OPENAI.url}/models`, { headers: { Authorization: `Bearer ${keyed.key}` } }))
    .with('groq', () => new Request(`${VOICE_GROQ.url}/models`, { headers: { Authorization: `Bearer ${keyed.key}` } }))
    .exhaustive();

  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(VOICE_CHECK_TIMEOUT_MS) });

    return response.ok ? null : voiceRefusal(name, response.status);
  } catch {
    return `${name} could not be reached. Check the internet connection.`;
  }
}

async function voiceGeminiTranscribe(key: string, { wav, language }: VoiceTypes.VoiceRecording): Promise<VoiceTypes.VoiceTry> {
  const prompt = [VOICE_TRANSCRIBE_PROMPT, VOICE_LANGUAGE_HINTS[language]].filter(Boolean).join(' ');

  const response = await fetch(`${VOICE_GEMINI.url}/${VOICE_GEMINI.model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'audio/wav', data: wav.toString('base64') } }] }],
      generationConfig: { temperature: 0, thinkingConfig: { thinkingBudget: 0 } },
    }),
    signal: AbortSignal.timeout(VOICE_TIMEOUT_MS),
  });

  if (!response.ok) {
    return { kind: 'failed', reason: voiceRefusal('Gemini', response.status) };
  }

  const parsed = voiceGeminiResponse.safeParse(await response.json());
  const text = parsed.success ? parsed.data.candidates[0]?.content?.parts.map((part) => part.text ?? '').join('') ?? '' : '';

  return { kind: 'text', text: text.trim() };
}

async function voiceWhisperTranscribe(
  service: typeof VOICE_OPENAI | typeof VOICE_GROQ,
  key: string,
  { wav, language }: VoiceTypes.VoiceRecording,
): Promise<VoiceTypes.VoiceTry> {
  const form = new FormData();

  form.set('file', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'dictation.wav');
  form.set('model', service.model);

  if (language !== 'auto') {
    form.set('language', language.slice(0, 2));
  }

  if (VOICE_WHISPER_PROMPTS[language]) {
    form.set('prompt', VOICE_WHISPER_PROMPTS[language]);
  }

  const response = await fetch(`${service.url}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(VOICE_TIMEOUT_MS),
  });

  const { name } = service;

  if (!response.ok) {
    return { kind: 'failed', reason: voiceRefusal(name, response.status) };
  }

  const parsed = voiceWhisperResponse.safeParse(await response.json());

  return parsed.success ? { kind: 'text', text: parsed.data.text.trim() } : { kind: 'failed', reason: `${name} sent an answer Miolo could not read.` };
}

function voiceRefusal(name: string, status: number): string {
  return match(status)
    .with(400, 403, 401, () => `${name} refused the key. Check that it is right and has access to this service.`)
    .with(429, () => `${name} says the key has reached its limit. Try again later.`)
    .otherwise(() => `${name} answered with an error (${status}). Try again in a moment.`);
}

export async function voiceCloudSpeak(keyed: VoiceTypes.VoiceKeyed, utterance: VoiceTypes.VoiceUtterance): Promise<VoiceTypes.VoiceSound> {
  const name = VOICE_PROVIDER_NAMES[keyed.provider];

  try {
    return await match(keyed.provider)
      .with('google', async () => voiceGeminiSpeak(keyed.key, utterance))
      .with('openai', async () => voiceOpenAiSpeak(keyed.key, utterance))
      .with('groq', () => ({ kind: 'failed' as const, reason: 'Groq has no voices for replies.' }))
      .exhaustive();
  } catch {
    return { kind: 'failed', reason: `${name} could not be reached, so the reply was not read. Miolo did not switch to another voice.` };
  }
}

export function voiceWav(pcm: Buffer, rate: number): Buffer {
  const head = Buffer.alloc(44);

  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([head, pcm]);
}

export function voiceSpokenText(text: string): string {
  return text
    .replace(/```[\s\S]*?```/gu, ' ')
    .replace(/^\|.*\|$/gmu, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/gu, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/gu, '$1')
    .replace(/https?:\/\/\S+/gu, ' ')
    .replace(/[*_`#>~]/gu, '')
    .replace(/[ \t]+/gu, ' ')
    .replace(/\n{2,}/gu, '\n')
    .trim();
}

async function voiceGeminiSpeak(key: string, { text, voice, language }: VoiceTypes.VoiceUtterance): Promise<VoiceTypes.VoiceSound> {
  const said = [VOICE_ACCENTS[language], text].filter(Boolean).join('\n');

  const response = await fetch(`${VOICE_GEMINI.url}/${VOICE_GEMINI_SPEECH}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: said }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    }),
    signal: AbortSignal.timeout(VOICE_TIMEOUT_MS * 2),
  });

  if (!response.ok) {
    return { kind: 'failed', reason: `${voiceRefusal('Gemini', response.status)} Miolo did not switch to another voice.` };
  }

  const parsed = voiceGeminiSpeech.safeParse(await response.json());
  const audio = parsed.success ? parsed.data.candidates[0]?.content?.parts.find((part) => part.inlineData)?.inlineData : undefined;

  if (!audio) {
    return { kind: 'failed', reason: 'Gemini sent no sound back. Try again.' };
  }

  const bytes = Buffer.from(audio.data, 'base64');

  return { kind: 'audio', wav: audio.mimeType.startsWith('audio/L16') ? voiceWav(bytes, VOICE_SPEECH_RATE) : bytes };
}

async function voiceOpenAiSpeak(key: string, { text, voice, language, speed }: VoiceTypes.VoiceUtterance): Promise<VoiceTypes.VoiceSound> {
  const response = await fetch(`${VOICE_OPENAI.url}/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: VOICE_OPENAI_SPEECH,
      voice,
      input: text,
      speed,
      response_format: 'wav',
      instructions: VOICE_ACCENTS[language] || undefined,
    }),
    signal: AbortSignal.timeout(VOICE_TIMEOUT_MS * 2),
  });

  if (!response.ok) {
    return { kind: 'failed', reason: `${voiceRefusal('OpenAI', response.status)} Miolo did not switch to another voice.` };
  }

  return { kind: 'audio', wav: Buffer.from(await response.arrayBuffer()) };
}
