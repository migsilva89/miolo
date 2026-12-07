import { useSyncExternalStore } from 'react';
import { rpc } from '../services/rpc/rpc.client';

const VOICE_SPEAK_CHUNK = 700;

const VOICE_SPEAK_FIRST = 240;

interface UseVoiceSpeakState {
  key: string | null;
  phase: 'idle' | 'loading' | 'playing';
  failure: { key: string; reason: string } | null;
}

interface UseVoiceSpeakRun {
  id: number;
  audio: HTMLAudioElement | null;
  finish: (() => void) | null;
}

const voiceSpeakListeners = new Set<() => void>();

interface UseVoiceSpeakStore {
  state: UseVoiceSpeakState;
}

const voiceSpeakStore: UseVoiceSpeakStore = {
  state: {
    key: null,
    phase: 'idle',
    failure: null,
  },
};

const voiceSpeakRun: UseVoiceSpeakRun = {
  id: 0,
  audio: null,
  finish: null,
};

export function useVoiceSpeak() {
  const state = useSyncExternalStore(voiceSpeakSubscribe, () => voiceSpeakStore.state);

  return { ...state, speak: voiceSpeakStart, stop: voiceSpeakStop };
}

function voiceSpeakStop() {
  voiceSpeakRun.id += 1;
  voiceSpeakRun.audio?.pause();
  voiceSpeakRun.audio = null;
  voiceSpeakRun.finish?.();
  voiceSpeakRun.finish = null;
  voiceSpeakSet({ key: null, phase: 'idle' });
}

function voiceSpeakStart(key: string, text: string, voice: string | null) {
  voiceSpeakStop();

  const id = voiceSpeakRun.id;
  const chunks = voiceSpeakChunks(text);

  voiceSpeakSet({
    key,
    phase: 'loading',
    failure: null,
  });

  const voiceSpeakFetch = (index: number) => (index < chunks.length ? rpc.voice.speak({ text: chunks[index] ?? '', voice }) : null);

  const voiceSpeakPlay = async (index: number, pending: ReturnType<typeof voiceSpeakFetch>): Promise<void> => {
    const result = await pending?.catch(() => ({ audio: null, reason: 'Miolo could not reach its service, so the reply was not read.', speed: 1 }));

    if (id !== voiceSpeakRun.id || !result) {
      return;
    }

    const next = voiceSpeakFetch(index + 1);

    if (!result.audio && !result.reason && next) {
      await voiceSpeakPlay(index + 1, next);

      return;
    }

    if (!result.audio) {
      voiceSpeakSet({
        key: null,
        phase: 'idle',
        failure: result.reason ? { key, reason: result.reason } : null,
      });

      return;
    }

    const audio = new Audio(`data:audio/wav;base64,${result.audio}`);

    audio.playbackRate = result.speed;

    voiceSpeakRun.audio = audio;
    voiceSpeakSet({ phase: 'playing' });

    await new Promise<void>((resolve) => {
      voiceSpeakRun.finish = resolve;
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      void audio.play().catch(() => resolve());
    });

    if (id !== voiceSpeakRun.id) {
      return;
    }

    if (next) {
      await voiceSpeakPlay(index + 1, next);

      return;
    }

    voiceSpeakStop();
  };

  void voiceSpeakPlay(0, voiceSpeakFetch(0));
}

function voiceSpeakSubscribe(listener: () => void) {
  voiceSpeakListeners.add(listener);

  return () => {
    voiceSpeakListeners.delete(listener);
  };
}

function voiceSpeakSet(change: Partial<UseVoiceSpeakState>) {
  voiceSpeakStore.state = { ...voiceSpeakStore.state, ...change };
  voiceSpeakListeners.forEach((listener) => listener());
}

function voiceSpeakChunks(text: string): string[] {
  const pieces = text.split(/\n{2,}/u).flatMap((paragraph) => (
    paragraph.length > VOICE_SPEAK_CHUNK ? paragraph.split(/(?<=[.!?])\s+/u) : [paragraph]
  )).map((piece) => piece.trim()).filter(Boolean);

  return pieces.reduce<string[]>((chunks, piece) => {
    const last = chunks.at(-1);
    const limit = chunks.length === 1 ? VOICE_SPEAK_FIRST : VOICE_SPEAK_CHUNK;

    if (last !== undefined && last.length + piece.length < limit) {
      chunks[chunks.length - 1] = `${last}\n\n${piece}`;
    } else {
      chunks.push(piece.slice(0, 3900));
    }

    return chunks;
  }, []);
}
