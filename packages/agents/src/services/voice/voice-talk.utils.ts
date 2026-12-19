import { VOICE_TALK } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { join } from 'node:path';
import { voiceLocalDownload, voiceLocalFolder, voiceLocalIsReady } from './voice-local.utils';
import { voiceTranscribeWav } from './voice-transcribe.utils';
import { VOICE_LOCAL_FILES, VOICE_TALK_FILLERS, VOICE_TALK_TIMING, VOICE_TALK_VAD } from './voice.constants';
import { voiceWav } from './voice.utils';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

const VOICE_TALK_EVENT = 'talk';

const VOICE_TALK_WINDOW_MS = (VOICE_TALK_VAD.window / VOICE_TALK.rate) * 1000;

const VOICE_TALK_PREROLL = Math.ceil(VOICE_TALK_TIMING.prerollMs / VOICE_TALK_WINDOW_MS);

export async function voiceTalkOpen(deps: VoiceTypes.VoiceServiceDeps): Promise<ContractsTypes.VoiceTalkOpened> {
  const { dictation } = deps.settings();

  if (!dictation) {
    return { kind: 'failed', reason: 'Choose how to dictate in Settings → Voice first.' };
  }

  if (dictation.provider === 'local' && !voiceLocalIsReady(deps, dictation.model ?? 'parakeet-v3')) {
    return { kind: 'failed', reason: 'The dictation model on this computer is not downloaded yet. Download it in Settings → Voice.' };
  }

  if (!voiceLocalIsReady(deps, 'silero-vad')) {
    voiceLocalDownload(deps, 'silero-vad');

    return { kind: 'preparing' };
  }

  voiceTalkEnd(deps);

  try {
    const { default: sherpa } = await import('sherpa-onnx-node');

    const vad = new sherpa.Vad({
      sileroVad: {
        model: join(voiceLocalFolder(deps, 'silero-vad'), VOICE_LOCAL_FILES['silero-vad'][0].name),
        threshold: VOICE_TALK_VAD.threshold,
        minSilenceDuration: VOICE_TALK_VAD.minSilence,
        minSpeechDuration: VOICE_TALK_VAD.minSpeech,
        windowSize: VOICE_TALK_VAD.window,
      },
      sampleRate: VOICE_TALK.rate,
      numThreads: 1,
      provider: 'cpu',
      debug: 0,
    }, VOICE_TALK_VAD.bufferS);

    const session: VoiceTypes.VoiceTalkSession = {
      id: crypto.randomUUID(),
      vad,
      events: new EventTarget(),
      phase: { state: 'idle' },
      clock: 0,
      seq: -1,
      pending: new Float32Array(0),
      preroll: [],
      turn: null,
      turnStartedAt: 0,
      playing: false,
      heldUntil: 0,
      muted: false,
      idle: null,
      hearing: Promise.resolve(),
    };

    deps.talk = session;
    voiceTalkKeepAlive(deps, session);

    return { kind: 'ready', sessionId: session.id };
  } catch {
    return { kind: 'failed', reason: 'Miolo could not start listening on this computer. Fetch the voice models again from Settings → Voice.' };
  }
}

export function voiceTalkHear(deps: VoiceTypes.VoiceServiceDeps, { sessionId, seq, audio, playing }: ContractsTypes.VoiceTalkHearInput): void {
  const session = voiceTalkFind(deps, sessionId);
  const pcm = Buffer.from(audio, 'base64');

  if (seq <= session.seq) {
    throw new Errors.VALIDATION_ERROR({ fields: { seq: { message: 'This sound frame is older than one already heard.' } } });
  }

  if (pcm.length > VOICE_TALK.frameBytesMax || pcm.length % 2 !== 0) {
    throw new Errors.VALIDATION_ERROR({ fields: { audio: { message: 'A sound frame holds at most 200 ms of 16-bit sound.' } } });
  }

  session.seq = seq;
  session.playing = playing;

  if (session.muted) {
    return;
  }

  voiceTalkKeepAlive(deps, session);

  const samples = new Float32Array(session.pending.length + pcm.length / 2);

  samples.set(session.pending);

  for (let index = 0; index < pcm.length / 2; index += 1) {
    samples[session.pending.length + index] = pcm.readInt16LE(index * 2) / 0x8000;
  }

  const whole = Math.floor(samples.length / VOICE_TALK_VAD.window) * VOICE_TALK_VAD.window;

  for (let start = 0; start < whole; start += VOICE_TALK_VAD.window) {
    const window = samples.slice(start, start + VOICE_TALK_VAD.window);

    session.vad.acceptWaveform(window);

    if (!session.vad.isEmpty()) {
      session.vad.clear();
    }

    session.clock += VOICE_TALK_WINDOW_MS;
    voiceTalkStep(deps, session, window);
  }

  session.pending = samples.slice(whole);
}

export function voiceTalkMute(deps: VoiceTypes.VoiceServiceDeps, { sessionId, muted }: ContractsTypes.VoiceTalkMuteInput): void {
  const session = voiceTalkFind(deps, sessionId);

  session.muted = muted;

  if (muted) {
    if (session.idle) {
      clearTimeout(session.idle);
    }

    session.idle = null;
    session.phase = { state: 'idle' };
    session.turn = null;
    session.pending = new Float32Array(0);
    session.vad.reset();

    return;
  }

  voiceTalkKeepAlive(deps, session);
}

export function voiceTalkClose(deps: VoiceTypes.VoiceServiceDeps, { sessionId }: ContractsTypes.VoiceTalkTarget): void {
  if (deps.talk?.id === sessionId) {
    voiceTalkEnd(deps);
  }
}

export async function* voiceTalkWatch(
  deps: VoiceTypes.VoiceServiceDeps,
  { sessionId, signal }: VoiceTypes.VoiceTalkWatchParams,
): AsyncGenerator<ContractsTypes.VoiceTalkEvent> {
  const session = voiceTalkFind(deps, sessionId);
  const listening = new AbortController();

  const events = new ReadableStream<ContractsTypes.VoiceTalkEvent>({
    start(controller) {
      const voiceTalkStop = () => {
        if (listening.signal.aborted) {
          return;
        }

        listening.abort();
        controller.close();
      };

      session.events.addEventListener(VOICE_TALK_EVENT, (event) => {
        // SAFETY: only voiceTalkSend dispatches on this target, always a CustomEvent holding a VoiceTalkEvent.
        const detail = (event as CustomEvent<ContractsTypes.VoiceTalkEvent>).detail;

        controller.enqueue(detail);

        if (detail.kind === 'closed') {
          voiceTalkStop();
        }
      }, { signal: listening.signal });
      signal?.addEventListener('abort', voiceTalkStop, { once: true });
    },
  });

  try {
    for await (const event of events) {
      yield event;
    }
  } finally {
    listening.abort();

    if (deps.talk === session) {
      voiceTalkEnd(deps);
    }
  }
}

function voiceTalkFind(deps: VoiceTypes.VoiceServiceDeps, sessionId: string): VoiceTypes.VoiceTalkSession {
  if (deps.talk?.id !== sessionId) {
    throw new Errors.NOT_FOUND({ resource: 'voice conversation', resourceId: sessionId });
  }

  return deps.talk;
}

function voiceTalkEnd(deps: VoiceTypes.VoiceServiceDeps): void {
  const session = deps.talk;

  if (!session) {
    return;
  }

  deps.talk = null;

  if (session.idle) {
    clearTimeout(session.idle);
  }

  session.vad.reset();
  voiceTalkSend(session, { kind: 'closed' });
}

function voiceTalkKeepAlive(deps: VoiceTypes.VoiceServiceDeps, session: VoiceTypes.VoiceTalkSession): void {
  if (session.idle) {
    clearTimeout(session.idle);
  }

  session.idle = setTimeout(() => {
    if (deps.talk === session) {
      voiceTalkEnd(deps);
    }
  }, VOICE_TALK_TIMING.idleMs);
}

function voiceTalkSend(session: VoiceTypes.VoiceTalkSession, event: ContractsTypes.VoiceTalkEvent): void {
  session.events.dispatchEvent(new CustomEvent(VOICE_TALK_EVENT, { detail: event }));
}

function voiceTalkStep(deps: VoiceTypes.VoiceServiceDeps, session: VoiceTypes.VoiceTalkSession, window: Float32Array): void {
  const { phase, clock } = session;

  if (session.playing) {
    session.heldUntil = clock + VOICE_TALK_TIMING.echoTailMs;
  }

  if (clock < session.heldUntil) {
    voiceTalkHold(deps, session);

    return;
  }

  const detected = session.vad.isDetected();

  session.preroll = [...session.preroll, window].slice(-VOICE_TALK_PREROLL);

  if (phase.state === 'idle') {
    if (detected) {
      session.phase = { state: 'confirming', startedAt: clock };
      session.turn = [...session.preroll];
    }

    return;
  }

  session.turn?.push(window);

  if (phase.state === 'confirming') {
    if (!detected) {
      session.phase = { state: 'idle' };
      session.turn = null;
    } else if (clock - phase.startedAt >= VOICE_TALK_TIMING.startMs) {
      session.phase = { state: 'speaking' };
      session.turnStartedAt = phase.startedAt;
      voiceTalkSend(session, { kind: 'speech-start' });
    }

    return;
  }

  if (clock - session.turnStartedAt >= VOICE_TALK_TIMING.turnMaxMs) {
    voiceTalkFinish(deps, session);

    return;
  }

  if (phase.state === 'speaking') {
    if (!detected) {
      session.phase = { state: 'ending', startedAt: clock };
    }

    return;
  }

  if (detected) {
    session.phase = { state: 'speaking' };
  } else if (clock - phase.startedAt >= VOICE_TALK_TIMING.silenceMs) {
    voiceTalkFinish(deps, session);
  }
}

function voiceTalkHold(deps: VoiceTypes.VoiceServiceDeps, session: VoiceTypes.VoiceTalkSession): void {
  session.preroll = [];

  if (session.phase.state === 'speaking' || session.phase.state === 'ending') {
    voiceTalkFinish(deps, session);
  } else {
    session.phase = { state: 'idle' };
    session.turn = null;
  }
}

function voiceTalkFinish(deps: VoiceTypes.VoiceServiceDeps, session: VoiceTypes.VoiceTalkSession): void {
  const windows = session.turn ?? [];

  session.phase = { state: 'idle' };
  session.turn = null;
  voiceTalkSend(session, { kind: 'speech-end' });

  session.hearing = session.hearing.then(async () => {
    const result = await voiceTranscribeWav(deps, voiceWav(voiceTalkPcm(windows), VOICE_TALK.rate));

    if (deps.talk !== session) {
      return;
    }

    if (result.reason !== null) {
      voiceTalkSend(session, { kind: 'failed', reason: result.reason });
    } else if (result.text && !voiceTalkIsFiller(result.text)) {
      voiceTalkSend(session, { kind: 'turn', text: result.text.trim() });
    }
  }).catch(() => {
    if (deps.talk === session) {
      voiceTalkSend(session, { kind: 'failed', reason: 'Miolo could not write down what you said. Say it again.' });
    }
  });
}

function voiceTalkPcm(windows: Float32Array[]): Buffer {
  const count = windows.reduce((sum, window) => sum + window.length, 0);
  const pcm = Buffer.alloc(count * 2);
  let at = 0;

  for (const window of windows) {
    for (const sample of window) {
      pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff), at);
      at += 2;
    }
  }

  return pcm;
}

function voiceTalkIsFiller(text: string): boolean {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/u).filter(Boolean);

  return words.every((word) => VOICE_TALK_FILLERS.has(word));
}
