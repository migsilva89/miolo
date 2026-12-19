import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { chatVoiceTalkFinished, chatVoiceTalkFloor, chatVoiceTalkFrame, chatVoiceTalkIsEcho, chatVoiceTalkLevel, chatVoiceTalkMissing, chatVoiceTalkReply } from '../components/chat/chat-voice-talk.utils';
import { rpc } from '../services/rpc/rpc.client';
import { rpcLineState, rpcLineWatch } from '../services/rpc/rpc.utils';
import { voiceSpeakNow, voiceSpeakStop, voiceSpeakStream } from '../services/voice/voice-speak.utils';
import { useVoiceSpeak } from './use-voice-speak';
import type * as ChatTypes from '../types/chat.types';
import type { BotChat, VoiceTalkEvent, VoiceTalkOpened } from '@miolo/contracts';

const VOICE_TALK_HINT = 'This message was spoken, and your reply will be read aloud. Answer in short spoken sentences, with no tables, lists, code or links unless asked. '
  + 'Before long work, say in one line what you are about to do. If the words look cut off or garbled, ask.';

const VOICE_TALK_FRAME = 4096;

const VOICE_TALK_IN_FLIGHT = 20;

const VOICE_TALK_ECHO_MS = 15_000;

const VOICE_TALK_POLL_MS = 500;

const VOICE_TALK_UNREACHABLE = 'Miolo could not reach its service. Try again.';

const VOICE_TALK_LOST = 'Miolo lost the connection to its service. Talk again when it is back.';

const VOICE_TALK_NO_MIC = 'No sound reaches Miolo from the microphone. Give Miolo microphone access in the system settings, then try again.';

interface UseVoiceTalkParams {
  scope: string;
  chat: BotChat | null;
  voice: string | null;
  send: (text: string, hint: string) => Promise<boolean>;
}

interface UseVoiceTalkRun {
  id: number;
  key: string;
  sessionId: string | null;
  seq: number;
  inFlight: number;
  isMuted: boolean;
  stream: MediaStream | null;
  audio: AudioContext | null;
  watching: AbortController;
  heard: { text: string; at: number }[];
}

interface UseVoiceTalkReading {
  floor: number;
  spoken: string;
  sawBusy: boolean;
  stream: ReturnType<typeof voiceSpeakStream> | null;
}

interface UseVoiceTalkState {
  base: 'off' | 'preparing' | 'listening' | 'hearing' | 'failed';
  reason: string | null;
  progress: number | null;
  isMuted: boolean;
  isWaiting: boolean;
  key: string | null;
}

interface UseVoiceTalkCurrent {
  id: number;
  end: () => void;
}

interface UseVoiceTalkOwner {
  handle: UseVoiceTalkCurrent | null;
  count: number;
}

const voiceTalkCurrent: UseVoiceTalkOwner = { handle: null, count: 0 };

const VOICE_TALK_OFF: UseVoiceTalkState = { base: 'off', reason: null, progress: null, isMuted: false, isWaiting: false, key: null };

export function useVoiceTalk({ scope, chat, voice, send }: UseVoiceTalkParams): ChatTypes.ChatVoiceTalk {
  const [state, setState] = useState<UseVoiceTalkState>(VOICE_TALK_OFF);
  const [level, setLevel] = useState(0);
  const speaking = useVoiceSpeak();
  const run = useRef<UseVoiceTalkRun | null>(null);
  const reading = useRef<UseVoiceTalkReading | null>(null);
  const latest = useRef<BotChat | null>(chat);
  const own = useRef<number | null>(null);
  const handlers = useRef({ send });

  useEffect(() => {
    handlers.current = { send };
  });

  const update = (change: Partial<UseVoiceTalkState>) => setState((current) => ({ ...current, ...change }));
  const isCurrent = (id: number) => voiceTalkCurrent.handle?.id === id;

  const finish = (id: number, reason: string | null) => {
    if (!isCurrent(id)) {
      return;
    }

    voiceTalkCurrent.handle = null;

    const current = run.current;

    run.current = null;
    reading.current = null;
    current?.watching.abort();
    current?.stream?.getTracks().forEach((track) => track.stop());
    void current?.audio?.close();

    if (current?.sessionId) {
      void rpc.voice.talk.close({ sessionId: current.sessionId }).catch(() => undefined);
    }

    if (current && voiceSpeakNow().key === current.key) {
      voiceSpeakStop();
    }

    setLevel(0);
    setState({
      ...VOICE_TALK_OFF,
      base: reason ? 'failed' : 'off',
      reason,
    });
  };

  const isPlaying = (current: UseVoiceTalkRun) => {
    const now = voiceSpeakNow();

    return now.key === current.key && now.phase !== 'idle';
  };

  const turn = async (current: UseVoiceTalkRun, text: string) => {
    const since = Date.now() - VOICE_TALK_ECHO_MS;

    current.heard = current.heard.filter((said) => said.at >= since);

    if (chatVoiceTalkIsEcho(text, current.heard.map((said) => said.text).join(' '))) {
      return;
    }

    if (isPlaying(current)) {
      voiceSpeakStop();
    }

    const next: UseVoiceTalkReading = { floor: chatVoiceTalkFloor(latest.current), spoken: '', sawBusy: false, stream: null };

    reading.current = next;
    update({ isWaiting: true, reason: null });

    const isSent = await handlers.current.send(text, VOICE_TALK_HINT);

    if (!isSent && reading.current === next) {
      reading.current = null;
      update({ isWaiting: false, reason: `Not sent: "${text}". Say it again.` });
    }
  };

  const heard = (current: UseVoiceTalkRun, event: VoiceTalkEvent) => {
    if (event.kind === 'speech-start') {
      update({ base: 'hearing' });
    } else if (event.kind === 'speech-end') {
      update({ base: 'listening' });
    } else if (event.kind === 'turn') {
      void turn(current, event.text);
    } else if (event.kind === 'failed') {
      update({ base: 'listening', reason: event.reason });
    } else {
      finish(current.id, null);
    }
  };

  const listen = async (current: UseVoiceTalkRun, sessionId: string) => {
    current.sessionId = sessionId;

    const events = await rpc.voice.talk.watch({ sessionId }, { signal: current.watching.signal });

    void (async () => {
      try {
        for await (const event of events) {
          if (!isCurrent(current.id)) {
            return;
          }

          heard(current, event);
        }

        finish(current.id, null);
      } catch {
        finish(current.id, current.watching.signal.aborted ? null : VOICE_TALK_UNREACHABLE);
      }
    })();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    }).catch(() => null);

    if (!stream) {
      finish(current.id, VOICE_TALK_NO_MIC);

      return;
    }

    current.stream = stream;

    if (!isCurrent(current.id)) {
      stream.getTracks().forEach((track) => track.stop());

      return;
    }

    const audio = new AudioContext();

    current.audio = audio;
    await audio.resume();

    const source = audio.createMediaStreamSource(stream);
    const processor = audio.createScriptProcessor(VOICE_TALK_FRAME, 1, 1);

    processor.onaudioprocess = (event) => {
      if (current.isMuted || current.inFlight >= VOICE_TALK_IN_FLIGHT || !isCurrent(current.id)) {
        return;
      }

      const frame = event.inputBuffer.getChannelData(0);

      setLevel(chatVoiceTalkLevel(frame));
      current.seq += 1;
      current.inFlight += 1;

      void rpc.voice.talk.hear({
        sessionId,
        seq: current.seq,
        audio: chatVoiceTalkFrame(frame, audio.sampleRate),
        playing: isPlaying(current),
      }).catch(() => undefined).finally(() => {
        current.inFlight -= 1;
      });
    };

    stream.getAudioTracks()[0]?.addEventListener('ended', () => finish(current.id, VOICE_TALK_NO_MIC));
    source.connect(processor);
    processor.connect(audio.destination);
    update({ base: 'listening', progress: null });
  };

  const prepare = async (id: number): Promise<VoiceTalkOpened | null> => {
    const opened = await rpc.voice.talk.open().catch(() => null);

    if (opened?.kind !== 'preparing' || !isCurrent(id)) {
      return opened;
    }

    const status = await new Promise<void>((resolve) => {
      setTimeout(resolve, VOICE_TALK_POLL_MS);
    }).then(async () => rpc.voice.status()).catch(() => null);

    const model = status?.models.find((item) => item.id === 'silero-vad');

    if (!model || model.state === 'failed') {
      return { kind: 'failed', reason: model?.reason ?? 'Miolo could not download what it needs to hear you. Try again.' };
    }

    update({ progress: model.bytes > 0 ? model.done / model.bytes : null });

    return prepare(id);
  };

  const start = async () => {
    voiceTalkCurrent.handle?.end();
    voiceTalkCurrent.count += 1;

    const id = voiceTalkCurrent.count;

    own.current = id;
    voiceTalkCurrent.handle = { id, end: () => finish(id, null) };
    setState({
      ...VOICE_TALK_OFF,
      base: 'preparing',
      key: `voice-talk:${id}`,
    });

    const status = await rpc.voice.status().catch(() => null);
    const missing = status ? chatVoiceTalkMissing(status) : VOICE_TALK_UNREACHABLE;

    if (missing) {
      finish(id, missing);

      return;
    }

    const opened = await prepare(id);

    if (!isCurrent(id)) {
      if (opened?.kind === 'ready') {
        void rpc.voice.talk.close({ sessionId: opened.sessionId }).catch(() => undefined);
      }

      return;
    }

    if (opened?.kind !== 'ready') {
      finish(id, opened?.kind === 'failed' ? opened.reason : VOICE_TALK_UNREACHABLE);

      return;
    }

    const current: UseVoiceTalkRun = {
      id,
      key: `voice-talk:${id}`,
      sessionId: null,
      seq: 0,
      inFlight: 0,
      isMuted: false,
      stream: null,
      audio: null,
      watching: new AbortController(),
      heard: [],
    };

    run.current = current;
    await listen(current, opened.sessionId).catch(() => finish(id, VOICE_TALK_UNREACHABLE));
  };

  const end = () => {
    if (own.current !== null && isCurrent(own.current)) {
      finish(own.current, null);
    } else {
      setState(VOICE_TALK_OFF);
    }
  };

  const mute = (isMuted: boolean) => {
    const current = run.current;

    if (!current?.sessionId) {
      return;
    }

    current.isMuted = isMuted;
    setLevel(0);
    update({ isMuted });
    void rpc.voice.talk.mute({ sessionId: current.sessionId, muted: isMuted }).catch(() => undefined);
  };

  const hush = (): boolean => {
    const current = run.current;

    if (!current || !isPlaying(current)) {
      return false;
    }

    voiceSpeakStop();
    reading.current = null;
    update({ isWaiting: false });

    return true;
  };

  const hushKey = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target instanceof HTMLElement ? event.target : null;

    if (target?.isContentEditable || target?.closest('input, textarea, select')) {
      return;
    }

    if (hush()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });

  const read = useEffectEvent((next: BotChat | null) => {
    latest.current = next;

    const current = run.current;
    const pending = reading.current;
    const answer = next && pending ? chatVoiceTalkReply(next, pending.floor) : null;

    if (!current || !pending || !answer) {
      return;
    }

    pending.sawBusy ||= answer.isBusy;

    const isDone = !answer.isBusy && (pending.sawBusy || answer.text !== '');
    const finished = chatVoiceTalkFinished(answer.text, isDone);

    if (finished.startsWith(pending.spoken)) {
      const fresh = finished.slice(pending.spoken.length).trim();

      if (fresh) {
        pending.stream ??= voiceSpeakStream(current.key, voice);
        pending.stream.add(fresh);
        current.heard.push({ text: fresh, at: Date.now() });
      }

      pending.spoken = finished;
    } else if (!pending.spoken.startsWith(finished)) {
      pending.spoken = finished;
    }

    if (isDone) {
      pending.stream?.end();
      reading.current = null;
      update({ isWaiting: false });
    }
  });

  useEffect(() => {
    read(chat);
  }, [chat]);

  const isActive = state.base !== 'off' && state.base !== 'failed';

  const lost = useEffectEvent(() => {
    run.current?.watching.abort();

    if (own.current !== null) {
      finish(own.current, VOICE_TALK_LOST);
    }
  });

  useEffect(() => {
    if (!isActive) {
      return undefined;
    }

    const voiceTalkEscape = (event: KeyboardEvent) => {
      if (event.key === ' ') {
        hushKey(event);

        return;
      }

      if (event.key !== 'Escape') {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      voiceTalkCurrent.handle?.end();
    };

    const voiceTalkHidden = () => {
      if (document.visibilityState === 'hidden') {
        voiceTalkCurrent.handle?.end();
      }
    };

    const voiceTalkLine = rpcLineWatch(() => {
      if (rpcLineState() === 'connected') {
        return;
      }

      lost();
    });

    window.addEventListener('keydown', voiceTalkEscape, true);
    document.addEventListener('visibilitychange', voiceTalkHidden);

    return () => {
      window.removeEventListener('keydown', voiceTalkEscape, true);
      document.removeEventListener('visibilitychange', voiceTalkHidden);
      voiceTalkLine();
    };
  }, [isActive]);

  const leave = useEffectEvent(() => {
    if (own.current !== null && isCurrent(own.current)) {
      finish(own.current, null);
    }
  });

  useEffect(() => () => leave(), [scope]);

  const isSpeaking = state.key !== null && speaking.key === state.key;

  const phase = ((): ChatTypes.ChatVoiceTalkPhase => {
    if (state.base !== 'listening') {
      return state.base;
    }

    if (isSpeaking && speaking.phase === 'playing') {
      return 'speaking';
    }

    return state.isWaiting || isSpeaking ? 'thinking' : 'listening';
  })();

  const failure = state.key !== null && speaking.failure?.key === state.key ? speaking.failure.reason : null;

  return {
    phase,
    reason: state.reason ?? failure,
    progress: state.progress,
    level,
    isMuted: state.isMuted,
    start: () => void start(),
    end,
    mute,
    hush: () => void hush(),
  };
}
