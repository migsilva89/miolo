import { rpc } from '../rpc/rpc.client';
import type * as VoiceTypes from '../../types/voice.types';
import type { VoiceSpeakResult } from '@miolo/contracts';

const VOICE_SPEAK_CHUNK = 700;

const VOICE_SPEAK_FIRST = 240;

const voiceSpeakListeners = new Set<() => void>();

const voiceSpeakStore: VoiceTypes.VoiceSpeakStore = {
  state: {
    key: null,
    phase: 'idle',
    failure: null,
  },
};

const voiceSpeakRun: VoiceTypes.VoiceSpeakRun = {
  id: 0,
  audio: null,
  finish: null,
  chunks: [],
  isOpen: false,
  wake: null,
};

export function voiceSpeakNow(): VoiceTypes.VoiceSpeakState {
  return voiceSpeakStore.state;
}

export function voiceSpeakStop() {
  voiceSpeakRun.id += 1;
  voiceSpeakRun.audio?.pause();
  voiceSpeakRun.audio = null;
  voiceSpeakRun.finish?.();
  voiceSpeakRun.finish = null;
  voiceSpeakRun.chunks = [];
  voiceSpeakRun.isOpen = false;
  voiceSpeakRun.wake?.();
  voiceSpeakRun.wake = null;
  voiceSpeakSet({ key: null, phase: 'idle' });
}

export function voiceSpeakStart(key: string, text: string, voice: string | null) {
  const stream = voiceSpeakStream(key, voice);

  voiceSpeakChunks(text).forEach((chunk) => stream.add(chunk));
  stream.end();
}

export function voiceSpeakStream(key: string, voice: string | null): VoiceTypes.VoiceSpeakStream {
  voiceSpeakStop();

  const id = voiceSpeakRun.id;

  voiceSpeakRun.isOpen = true;
  voiceSpeakSet({
    key,
    phase: 'loading',
    failure: null,
  });

  const fetched = new Map<number, Promise<VoiceSpeakResult>>();

  const voiceSpeakFetch = (index: number) => {
    const text = voiceSpeakRun.chunks.at(index);

    if (text === undefined || id !== voiceSpeakRun.id) {
      return null;
    }

    const pending = fetched.get(index) ?? rpc.voice.speak({ text, voice })
      .catch(() => ({ audio: null, reason: 'Miolo could not reach its service, so the reply was not read.', speed: 1 }));

    fetched.set(index, pending);

    return pending;
  };

  const voiceSpeakNext = async (index: number): Promise<void> => {
    if (id === voiceSpeakRun.id && index >= voiceSpeakRun.chunks.length && voiceSpeakRun.isOpen) {
      voiceSpeakSet({ phase: 'loading' });
      await new Promise<void>((resolve) => {
        voiceSpeakRun.wake = resolve;
      });

      return voiceSpeakNext(index);
    }

    if (id !== voiceSpeakRun.id) {
      return;
    }

    const result = await voiceSpeakFetch(index);

    if (id !== voiceSpeakRun.id) {
      return;
    }

    if (!result) {
      voiceSpeakStop();

      return;
    }

    void voiceSpeakFetch(index + 1);

    if (!result.audio) {
      if (!result.reason) {
        return voiceSpeakNext(index + 1);
      }

      voiceSpeakStop();
      voiceSpeakSet({ failure: { key, reason: result.reason } });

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

    if (id === voiceSpeakRun.id) {
      voiceSpeakRun.audio = null;
    }

    return voiceSpeakNext(index + 1);
  };

  void voiceSpeakNext(0);

  return {
    add: (text) => {
      if (id !== voiceSpeakRun.id || !text.trim()) {
        return;
      }

      voiceSpeakRun.chunks.push(text.trim().slice(0, 3900));
      voiceSpeakRun.wake?.();
    },
    end: () => {
      if (id !== voiceSpeakRun.id) {
        return;
      }

      voiceSpeakRun.isOpen = false;
      voiceSpeakRun.wake?.();
    },
  };
}

export function voiceSpeakSubscribe(listener: () => void) {
  voiceSpeakListeners.add(listener);

  return () => {
    voiceSpeakListeners.delete(listener);
  };
}

function voiceSpeakSet(change: Partial<VoiceTypes.VoiceSpeakState>) {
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
