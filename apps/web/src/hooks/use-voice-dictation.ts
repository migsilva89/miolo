import { useEffect, useRef, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';

const VOICE_RATE = 16_000;

const VOICE_MAX_S = 600;

const VOICE_FRAME = 2048;

const VOICE_PREROLL_S = 0.6;

const VOICE_WARM_MS = 20_000;

interface UseVoiceDictationMic {
  stream: MediaStream;
  audio: AudioContext;
  ring: Float32Array[];
  take: Float32Array[] | null;
  startedAt: number;
  coolTimer: ReturnType<typeof setTimeout> | null;
}

interface UseVoiceDictationParams {
  onText: (text: string) => void;
  onFailure: (reason: string) => void;
}

export function useVoiceDictation({ onText, onFailure }: UseVoiceDictationParams) {
  const [phase, setPhase] = useState<'idle' | 'starting' | 'recording' | 'transcribing'>('idle');
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const mic = useRef<UseVoiceDictationMic | null>(null);
  const opening = useRef<Promise<UseVoiceDictationMic | null> | null>(null);
  const handlers = useRef({ onText, onFailure });
  const stopAsked = useRef<boolean | null>(null);

  useEffect(() => {
    handlers.current = { onText, onFailure };
  });

  const cool = () => {
    const current = mic.current;

    mic.current = null;
    current?.stream.getTracks().forEach((track) => track.stop());
    void current?.audio.close();
  };

  const coolLater = (current: UseVoiceDictationMic) => {
    if (current.coolTimer) {
      clearTimeout(current.coolTimer);
    }

    current.coolTimer = setTimeout(() => {
      if (mic.current === current && !current.take) {
        cool();
      }
    }, VOICE_WARM_MS);
  };

  const open = async (audio: AudioContext): Promise<UseVoiceDictationMic | null> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      await audio.resume();

      const source = audio.createMediaStreamSource(stream);
      const processor = audio.createScriptProcessor(VOICE_FRAME, 1, 1);
      const keep = Math.ceil((VOICE_PREROLL_S * audio.sampleRate) / VOICE_FRAME);

      const current: UseVoiceDictationMic = {
        stream,
        audio,
        ring: [],
        take: null,
        startedAt: 0,
        coolTimer: null,
      };

      processor.onaudioprocess = (event) => {
        const frame = new Float32Array(event.inputBuffer.getChannelData(0));

        if (current.take) {
          current.take.push(frame);
          setLevel(Math.min(1, Math.sqrt(frame.reduce((sum, value) => sum + value * value, 0) / frame.length) * 6));

          return;
        }

        current.ring.push(frame);
        current.ring.splice(0, Math.max(0, current.ring.length - keep));
      };

      source.connect(processor);
      processor.connect(audio.destination);
      mic.current = current;
      coolLater(current);

      return current;
    } catch {
      void audio.close();

      return null;
    }
  };

  const ready = async (): Promise<UseVoiceDictationMic | null> => {
    if (mic.current) {
      return mic.current;
    }

    const audio = new AudioContext();

    opening.current ??= open(audio).finally(() => {
      opening.current = null;
    });

    return opening.current;
  };

  const warm = () => {
    void ready();
  };

  const wasStopAsked = () => stopAsked.current === true;

  const stop = () => {
    if (stopAsked.current === false) {
      stopAsked.current = true;

      return;
    }

    const current = mic.current;
    const chunks = current?.take;

    if (!current || !chunks) {
      return;
    }

    current.take = null;
    current.ring = [];
    coolLater(current);
    setLevel(0);
    setSeconds(0);

    const samples = voiceDictationJoin(chunks);

    if (samples.length < current.audio.sampleRate / 2) {
      setPhase('idle');

      return;
    }

    setPhase('transcribing');

    void rpc.voice.transcribe({ audio: voiceDictationWav(samples, current.audio.sampleRate) }).then((result) => {
      if (result.text) {
        handlers.current.onText(result.text);
      } else if (result.reason) {
        handlers.current.onFailure(result.reason);
      }
    }, () => handlers.current.onFailure('Miolo could not transcribe this. Try again.')).finally(() => setPhase('idle'));
  };

  const start = async () => {
    if (mic.current?.take || phase !== 'idle') {
      return;
    }

    stopAsked.current = false;
    setPhase(mic.current ? 'recording' : 'starting');

    const current = await ready();

    if (!current) {
      stopAsked.current = null;
      setPhase('idle');
      handlers.current.onFailure('No sound reaches Miolo from the microphone. Give Miolo microphone access in the system settings, then try again.');

      return;
    }

    current.take = [...current.ring];
    current.startedAt = Date.now();

    const isStopAsked = wasStopAsked();

    stopAsked.current = null;
    setPhase('recording');

    if (isStopAsked) {
      stop();
    }
  };

  useEffect(() => {
    if (phase !== 'recording') {
      return undefined;
    }

    const timer = setInterval(() => {
      const startedAt = mic.current?.startedAt ?? Date.now();
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);

      setSeconds(elapsed);

      if (elapsed >= VOICE_MAX_S) {
        stop();
      }
    }, 250);

    return () => clearInterval(timer);
  });

  useEffect(() => () => {
    const current = mic.current;

    mic.current = null;

    if (current?.coolTimer) {
      clearTimeout(current.coolTimer);
    }

    current?.stream.getTracks().forEach((track) => track.stop());
    void current?.audio.close();
  }, []);

  return { phase, level, seconds, start, stop, warm };
}

function voiceDictationJoin(chunks: Float32Array[]): Float32Array {
  const joined = new Float32Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;

  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }

  return joined;
}

function voiceDictationWav(samples: Float32Array, rate: number): string {
  const ratio = rate / VOICE_RATE;
  const length = Math.floor(samples.length / ratio);
  const view = new DataView(new ArrayBuffer(44 + length * 2));

  const voiceDictationText = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index));
    }
  };

  voiceDictationText(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  voiceDictationText(8, 'WAVE');
  voiceDictationText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, VOICE_RATE, true);
  view.setUint32(28, VOICE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  voiceDictationText(36, 'data');
  view.setUint32(40, length * 2, true);

  for (let index = 0; index < length; index += 1) {
    const from = Math.floor(index * ratio);
    const to = Math.max(from + 1, Math.floor((index + 1) * ratio));
    let sum = 0;

    for (let at = from; at < to; at += 1) {
      sum += samples[at] ?? 0;
    }

    const value = Math.max(-1, Math.min(1, sum / (to - from)));

    view.setInt16(44 + index * 2, value < 0 ? value * 0x8000 : value * 0x7fff, true);
  }

  const bytes = new Uint8Array(view.buffer);
  let binary = '';

  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }

  return btoa(binary);
}
