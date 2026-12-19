import { VOICE_LOCAL_MODELS, VOICE_SPEECH_VOICES } from '@miolo/contracts';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { match } from 'ts-pattern';
import { VOICE_LOCAL_FILES, VOICE_LOCAL_FOLDER, VOICE_LOCAL_RATE, VOICE_LOCAL_THREADS, VOICE_SUPERTONIC_STEPS, VOICE_WHISPER_CHUNK_S } from './voice.constants';
import { voiceWav } from './voice.utils';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export function voiceLocalFolder(deps: VoiceTypes.VoiceServiceParams, model: ContractsTypes.VoiceLocalModel): string {
  return join(deps.dataDir, VOICE_LOCAL_FOLDER, model);
}

export function voiceLocalIsReady(deps: VoiceTypes.VoiceServiceParams, model: ContractsTypes.VoiceLocalModel): boolean {
  const folder = voiceLocalFolder(deps, model);

  return VOICE_LOCAL_FILES[model].every((file) => {
    const path = join(folder, file.name);

    return existsSync(path) && statSync(path).size === file.bytes;
  });
}

export function voiceLocalStates(deps: VoiceTypes.VoiceServiceDeps): ContractsTypes.VoiceModelState[] {
  return VOICE_LOCAL_MODELS.map(({ id, name, bytes }) => {
    const download = deps.downloads.get(id);

    if (download) {
      return { id, name, bytes, state: download.state, done: download.done, reason: download.reason };
    }

    const isReady = voiceLocalIsReady(deps, id);

    return { id, name, bytes, state: isReady ? 'ready' : 'absent', done: isReady ? bytes : 0, reason: null };
  });
}

export function voiceLocalDownload(deps: VoiceTypes.VoiceServiceDeps, model: ContractsTypes.VoiceLocalModel): void {
  if (deps.downloads.get(model)?.state === 'downloading' || voiceLocalIsReady(deps, model)) {
    return;
  }

  const download: VoiceTypes.VoiceDownload = { done: 0, state: 'downloading', reason: null, abort: new AbortController() };

  deps.downloads.set(model, download);

  void voiceLocalFetchAll(deps, model, download).then((reason) => {
    if (reason === null && deps.downloads.get(model) === download) {
      deps.downloads.delete(model);
    } else if (reason !== null) {
      download.state = 'failed';
      download.reason = reason;
    }
  }, () => {
    download.state = 'failed';
    download.reason = download.abort.signal.aborted ? 'Download stopped.' : 'The download was cut off. See that this computer is online, then start it again.';
  });
}

export async function voiceLocalRemove(deps: VoiceTypes.VoiceServiceDeps, model: ContractsTypes.VoiceLocalModel): Promise<void> {
  deps.downloads.get(model)?.abort.abort();
  deps.downloads.delete(model);

  if (deps.loaded?.model === model) {
    deps.loaded = null;
  }

  if (model === 'supertonic') {
    deps.speaker = null;
  }

  await rm(voiceLocalFolder(deps, model), { recursive: true, force: true });
}

export async function voiceLocalTranscribe(
  deps: VoiceTypes.VoiceServiceDeps,
  model: ContractsTypes.VoiceDictationModel,
  recording: VoiceTypes.VoiceRecording,
): Promise<VoiceTypes.VoiceTry> {
  if (!voiceLocalIsReady(deps, model)) {
    return { kind: 'failed', reason: 'The model on this computer is not downloaded yet. Download it in Settings → Voice.' };
  }

  const language = model === 'whisper-turbo' ? recording.language : 'auto';

  if (deps.loaded?.model !== model || deps.loaded.language !== language) {
    deps.loaded = {
      model,
      language,
      recognizer: import('sherpa-onnx-node').then(async ({ default: sherpa }) => sherpa.OfflineRecognizer.createAsync(voiceLocalConfig(deps, model, language))),
    };
  }

  try {
    const recognizer = await deps.loaded.recognizer;
    const samples = voiceLocalSamples(recording.wav);
    const size = model === 'whisper-turbo' ? VOICE_WHISPER_CHUNK_S * VOICE_LOCAL_RATE : samples.length;
    const parts = Array.from({ length: Math.ceil(samples.length / size) }, (_, index) => samples.subarray(index * size, (index + 1) * size));

    const texts = await parts.reduce<Promise<string[]>>(async (earlier, part) => {
      const done = await earlier;
      const stream = recognizer.createStream();

      stream.acceptWaveform({ samples: part, sampleRate: VOICE_LOCAL_RATE });
      await recognizer.decodeAsync(stream);

      return [...done, recognizer.getResult(stream).text.trim()];
    }, Promise.resolve([]));

    return { kind: 'text', text: texts.filter(Boolean).join(' ') };
  } catch {
    deps.loaded = null;

    return { kind: 'failed', reason: 'The local model failed on this recording. Try once more, or fetch the model again from Settings → Voice.' };
  }
}

async function voiceLocalFetchAll(
  deps: VoiceTypes.VoiceServiceDeps,
  model: ContractsTypes.VoiceLocalModel,
  download: VoiceTypes.VoiceDownload,
): Promise<string | null> {
  const folder = voiceLocalFolder(deps, model);

  await mkdir(folder, { recursive: true });

  return voiceLocalFetchFrom(folder, VOICE_LOCAL_FILES[model], download);
}

async function voiceLocalFetchFrom(
  folder: string,
  files: readonly VoiceTypes.VoiceLocalFile[],
  download: VoiceTypes.VoiceDownload,
): Promise<string | null> {
  if (files.length === 0) {
    return null;
  }

  const [file, ...rest] = files;

  const path = join(folder, file.name);

  if (existsSync(path) && statSync(path).size === file.bytes) {
    download.done += file.bytes;

    return voiceLocalFetchFrom(folder, rest, download);
  }

  const response = await fetch(file.url, { signal: download.abort.signal });

  if (!response.ok || !response.body) {
    return `The download answered ${response.status}. Try again.`;
  }

  const part = `${path}.part`;
  const writer = Bun.file(part).writer();
  const reader = response.body.getReader();

  const voiceLocalPump = async (): Promise<void> => {
    const { done, value } = await reader.read();

    if (done) {
      return;
    }

    await writer.write(value);
    download.done += value.byteLength;

    return voiceLocalPump();
  };

  await voiceLocalPump();
  await writer.end();

  if (await voiceLocalHash(part) !== file.sha256) {
    await rm(part, { force: true });

    return 'A downloaded file was damaged. Try again.';
  }

  await rename(part, path);

  return voiceLocalFetchFrom(folder, rest, download);
}

async function voiceLocalHash(path: string): Promise<string> {
  const hash = createHash('sha256');

  for await (const chunk of createReadStream(path)) {
    hash.update(chunk);
  }

  return hash.digest('hex');
}

function voiceLocalConfig(deps: VoiceTypes.VoiceServiceParams, model: ContractsTypes.VoiceDictationModel, language: ContractsTypes.VoiceLanguage) {
  const voiceLocalFile = (name: string) => join(voiceLocalFolder(deps, model), name);
  const common = { numThreads: VOICE_LOCAL_THREADS, provider: 'cpu', debug: 0 };

  return match(model)
    .with('parakeet-v3', () => ({
      featConfig: { sampleRate: VOICE_LOCAL_RATE, featureDim: 80 },
      modelConfig: {
        transducer: { encoder: voiceLocalFile('encoder.int8.onnx'), decoder: voiceLocalFile('decoder.int8.onnx'), joiner: voiceLocalFile('joiner.int8.onnx') },
        tokens: voiceLocalFile('tokens.txt'),
        modelType: 'nemo_transducer',
        ...common,
      },
    }))
    .with('whisper-turbo', () => ({
      featConfig: { sampleRate: VOICE_LOCAL_RATE, featureDim: 80 },
      modelConfig: {
        whisper: {
          encoder: voiceLocalFile('turbo-encoder.int8.onnx'),
          decoder: voiceLocalFile('turbo-decoder.onnx'),
          language: language === 'auto' ? '' : language.slice(0, 2),
          task: 'transcribe',
          tailPaddings: -1,
        },
        tokens: voiceLocalFile('turbo-tokens.txt'),
        ...common,
      },
    }))
    .exhaustive();
}

function voiceLocalSamples(wav: Buffer): Float32Array {
  const at = wav.indexOf('data', 12);
  const start = at < 0 ? 44 : at + 8;
  const count = Math.floor((wav.length - start) / 2);
  const samples = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    samples[index] = wav.readInt16LE(start + index * 2) / 0x8000;
  }

  return samples;
}

export async function voiceLocalEngineCheck(): Promise<'opened' | 'refused'> {
  const { default: sherpa } = await import('sherpa-onnx-node');

  return sherpa.OfflineRecognizer.createAsync({
    featConfig: { sampleRate: VOICE_LOCAL_RATE, featureDim: 80 },
    modelConfig: { tokens: 'missing-tokens.txt', numThreads: 1, provider: 'cpu', debug: 0 },
  }).then(() => 'opened' as const, () => 'refused' as const);
}

export async function voiceLocalSpeak(deps: VoiceTypes.VoiceServiceDeps, utterance: VoiceTypes.VoiceUtterance): Promise<VoiceTypes.VoiceSound> {
  if (!voiceLocalIsReady(deps, 'supertonic')) {
    return { kind: 'failed', reason: 'The voice on this computer is not downloaded yet. Download it in Settings → Voice.' };
  }

  const voiceLocalSpeakerFile = (name: string) => join(voiceLocalFolder(deps, 'supertonic'), name);

  deps.speaker ??= import('sherpa-onnx-node').then(async ({ default: sherpa }) => sherpa.OfflineTts.createAsync({
    model: {
      supertonic: {
        durationPredictor: voiceLocalSpeakerFile('duration_predictor.int8.onnx'),
        textEncoder: voiceLocalSpeakerFile('text_encoder.int8.onnx'),
        vectorEstimator: voiceLocalSpeakerFile('vector_estimator.int8.onnx'),
        vocoder: voiceLocalSpeakerFile('vocoder.int8.onnx'),
        ttsJson: voiceLocalSpeakerFile('tts.json'),
        unicodeIndexer: voiceLocalSpeakerFile('unicode_indexer.bin'),
        voiceStyle: voiceLocalSpeakerFile('voice.bin'),
      },
      numThreads: VOICE_LOCAL_THREADS,
      provider: 'cpu',
      debug: 0,
    },
    maxNumSentences: 1,
  }));

  try {
    const speaker = await deps.speaker;
    const voices: readonly string[] = VOICE_SPEECH_VOICES.local;

    const sound = await speaker.generateAsync({
      text: utterance.text,
      generationConfig: {
        sid: Math.max(0, voices.indexOf(utterance.voice)),
        speed: utterance.speed,
        numSteps: VOICE_SUPERTONIC_STEPS,
        extra: { lang: utterance.language === 'auto' ? 'en' : utterance.language.slice(0, 2) },
      },
    });

    const pcm = Buffer.alloc(sound.samples.length * 2);

    sound.samples.forEach((sample, index) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff), index * 2));

    return { kind: 'audio', wav: voiceWav(pcm, sound.sampleRate) };
  } catch {
    deps.speaker = null;

    return { kind: 'failed', reason: 'The voice on this computer could not read this. Try again.' };
  }
}
