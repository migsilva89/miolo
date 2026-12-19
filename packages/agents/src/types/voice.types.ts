import { z } from 'zod';
import type * as ContractsTypes from '@miolo/contracts';
import type { OfflineRecognizer, OfflineTts, Vad } from 'sherpa-onnx-node';

export const voiceGeminiResponse = z.object({
  candidates: z.array(z.object({
    content: z.object({ parts: z.array(z.object({ text: z.string().optional() })).default([]) }).optional(),
  })).default([]),
});

export const voiceWhisperResponse = z.object({ text: z.string() });

export interface VoiceKeyStore {
  get: (provider: ContractsTypes.VoiceCloudProvider) => Promise<string | null>;
  set: (provider: ContractsTypes.VoiceCloudProvider, key: string) => Promise<void>;
}

export interface VoiceServiceParams {
  keys: VoiceKeyStore;
  dataDir: string;
  settings: () => ContractsTypes.VoiceSettings;
}

export interface VoiceLocalFile {
  name: string;
  url: string;
  bytes: number;
  sha256: string;
}

export interface VoiceDownload {
  done: number;
  state: 'downloading' | 'failed';
  reason: string | null;
  abort: AbortController;
}

export interface VoiceLoaded {
  model: ContractsTypes.VoiceDictationModel;
  language: ContractsTypes.VoiceLanguage;
  recognizer: Promise<OfflineRecognizer>;
}

export type VoiceTalkPhase =
  | { state: 'idle' }
  | { state: 'confirming'; startedAt: number }
  | { state: 'speaking' }
  | { state: 'ending'; startedAt: number };

export interface VoiceTalkSession {
  id: string;
  vad: Vad;
  events: EventTarget;
  phase: VoiceTalkPhase;
  clock: number;
  seq: number;
  pending: Float32Array;
  preroll: Float32Array[];
  turn: Float32Array[] | null;
  turnStartedAt: number;
  playing: boolean;
  heldUntil: number;
  muted: boolean;
  idle: ReturnType<typeof setTimeout> | null;
  hearing: Promise<void>;
}

export type VoiceTalkWatchParams = ContractsTypes.VoiceTalkTarget & { signal?: AbortSignal };

export interface VoiceServiceDeps extends VoiceServiceParams {
  downloads: Map<ContractsTypes.VoiceLocalModel, VoiceDownload>;
  loaded: VoiceLoaded | null;
  speaker: Promise<OfflineTts> | null;
  talk: VoiceTalkSession | null;
}

export interface VoiceUtterance {
  text: string;
  voice: string;
  language: ContractsTypes.VoiceLanguage;
  speed: number;
}

export const voiceGeminiSpeech = z.object({
  candidates: z.array(z.object({
    content: z.object({ parts: z.array(z.object({ inlineData: z.object({ mimeType: z.string(), data: z.string() }).optional() })).default([]) }).optional(),
  })).default([]),
});

export type VoiceSound = { kind: 'audio'; wav: Buffer } | { kind: 'failed'; reason: string };

export interface VoiceKeyed {
  provider: ContractsTypes.VoiceCloudProvider;
  key: string;
}

export interface VoiceRecording {
  wav: Buffer;
  language: ContractsTypes.VoiceLanguage;
}

export type VoiceTry = { kind: 'text'; text: string } | { kind: 'failed'; reason: string };
