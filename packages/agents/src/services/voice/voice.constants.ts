export const VOICE_TIMEOUT_MS = 30_000;

export const VOICE_CHECK_TIMEOUT_MS = 15_000;

export const VOICE_PROVIDER_NAMES = {
  google: 'Gemini',
  openai: 'OpenAI',
  groq: 'Groq',
} as const;

export const VOICE_GEMINI = {
  model: 'gemini-2.5-flash',
  url: 'https://generativelanguage.googleapis.com/v1beta/models',
} as const;

export const VOICE_OPENAI = {
  name: 'OpenAI',
  model: 'gpt-4o-transcribe',
  url: 'https://api.openai.com/v1',
} as const;

export const VOICE_GROQ = {
  name: 'Groq',
  model: 'whisper-large-v3-turbo',
  url: 'https://api.groq.com/openai/v1',
} as const;

export const VOICE_TRANSCRIBE_PROMPT = [
  'Transcribe this recording word for word, as the speaker said it.',
  'Write only the words spoken: no answer, no comment, no quotes, no labels, no timestamps.',
  'Add normal punctuation. If nothing is said, reply with nothing.',
].join(' ');

export const VOICE_LANGUAGE_HINTS = {
  auto: '',
  'pt-PT': 'The speaker speaks European Portuguese. Write it in European Portuguese with Portugal spelling (for example "facto", "equipa", "ecrã", "telemóvel"), never Brazilian Portuguese.',
  'pt-BR': 'The speaker speaks Brazilian Portuguese. Write it in Brazilian Portuguese.',
  en: 'The speaker speaks English.',
  es: 'The speaker speaks Spanish.',
  fr: 'The speaker speaks French.',
  de: 'The speaker speaks German.',
  it: 'The speaker speaks Italian.',
} as const;

export const VOICE_WHISPER_PROMPTS = {
  auto: '',
  'pt-PT': 'Olá, isto é português de Portugal: a equipa viu o facto no ecrã do telemóvel.',
  'pt-BR': 'Olá, isto é português do Brasil.',
  en: '',
  es: '',
  fr: '',
  de: '',
  it: '',
} as const;

export const VOICE_LOCAL_FOLDER = 'voice';

export const VOICE_LOCAL_THREADS = 4;

export const VOICE_LOCAL_RATE = 16_000;

export const VOICE_WHISPER_CHUNK_S = 28;

const VOICE_PARAKEET_URL = 'https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/2bda32ec70b097a55adaa07d9a7173915b43cc78';

const VOICE_WHISPER_URL = 'https://huggingface.co/csukuangfj/sherpa-onnx-whisper-turbo/resolve/2ca6ff69fc878651b770880507669577ac41c2ff';

const VOICE_SUPERTONIC_URL = 'https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/cca5a0e6c96e1d2c720986bf7e75fcc81dee3ae4';

const VOICE_SILERO_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models';

export const VOICE_GEMINI_SPEECH = 'gemini-3.8-flash-tts';

export const VOICE_OPENAI_SPEECH = 'gpt-4o-mini-tts';

export const VOICE_SPEECH_RATE = 24_000;

export const VOICE_SUPERTONIC_STEPS = 8;

export const VOICE_ACCENTS = {
  auto: '',
  'pt-PT': 'Read this aloud in Portuguese from Portugal, with a natural European Portuguese accent (never Brazilian):',
  'pt-BR': 'Read this aloud in Brazilian Portuguese:',
  en: 'Read this aloud in English:',
  es: 'Read this aloud in Spanish:',
  fr: 'Read this aloud in French:',
  de: 'Read this aloud in German:',
  it: 'Read this aloud in Italian:',
} as const;

export const VOICE_LOCAL_FILES = {
  'parakeet-v3': [
    { name: 'encoder.int8.onnx', url: `${VOICE_PARAKEET_URL}/encoder.int8.onnx`, bytes: 652_184_281, sha256: 'acfc2b4456377e15d04f0243af540b7fe7c992f8d898d751cf134c3a55fd2247' },
    { name: 'decoder.int8.onnx', url: `${VOICE_PARAKEET_URL}/decoder.int8.onnx`, bytes: 11_845_275, sha256: '179e50c43d1a9de79c8a24149a2f9bac6eb5981823f2a2ed88d655b24248db4e' },
    { name: 'joiner.int8.onnx', url: `${VOICE_PARAKEET_URL}/joiner.int8.onnx`, bytes: 6_355_277, sha256: '3164c13fc2821009440d20fcb5fdc78bff28b4db2f8d0f0b329101719c0948b3' },
    { name: 'tokens.txt', url: `${VOICE_PARAKEET_URL}/tokens.txt`, bytes: 93_939, sha256: 'd58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d' },
  ],
  'whisper-turbo': [
    { name: 'turbo-encoder.int8.onnx', url: `${VOICE_WHISPER_URL}/turbo-encoder.int8.onnx`, bytes: 674_716_297, sha256: 'b02dcdf54f348741e93fe732b67d933c8dcb6735655f710640143081db38878b' },
    { name: 'turbo-decoder.onnx', url: `${VOICE_WHISPER_URL}/turbo-decoder.onnx`, bytes: 636_209_532, sha256: 'b24db5d90fa230c5eaa6b823d74862ced9e0d1dc3e01ec46601968e8db0e09ec' },
    { name: 'turbo-tokens.txt', url: `${VOICE_WHISPER_URL}/turbo-tokens.txt`, bytes: 816_730, sha256: 'b34b360dbb493e781e479794586d661700670d65564001f23024971d1f2fa126' },
  ],
  supertonic: [
    { name: 'duration_predictor.int8.onnx', url: `${VOICE_SUPERTONIC_URL}/duration_predictor.int8.onnx`, bytes: 3_700_147, sha256: 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db' },
    { name: 'text_encoder.int8.onnx', url: `${VOICE_SUPERTONIC_URL}/text_encoder.int8.onnx`, bytes: 36_416_150, sha256: 'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff' },
    { name: 'vector_estimator.int8.onnx', url: `${VOICE_SUPERTONIC_URL}/vector_estimator.int8.onnx`, bytes: 78_400_833, sha256: '20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd' },
    { name: 'vocoder.int8.onnx', url: `${VOICE_SUPERTONIC_URL}/vocoder.int8.onnx`, bytes: 25_991_073, sha256: 'e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152' },
    { name: 'unicode_indexer.bin', url: `${VOICE_SUPERTONIC_URL}/unicode_indexer.bin`, bytes: 262_144, sha256: '8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30' },
    { name: 'voice.bin', url: `${VOICE_SUPERTONIC_URL}/voice.bin`, bytes: 517_168, sha256: '67d5209b0ee8ce6c74105ffbe12fe6a7628aea3b4ba2fcb308a4a67938a93ce8' },
    { name: 'tts.json', url: `${VOICE_SUPERTONIC_URL}/tts.json`, bytes: 8_253, sha256: '42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09' },
  ],
  'silero-vad': [
    { name: 'silero_vad.onnx', url: `${VOICE_SILERO_URL}/silero_vad.onnx`, bytes: 643_854, sha256: '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6' },
  ],
} as const;

export const VOICE_TALK_VAD = {
  threshold: 0.5,
  minSilence: 0.2,
  minSpeech: 0.1,
  window: 512,
  bufferS: 60,
} as const;

export const VOICE_TALK_TIMING = {
  startMs: 250,
  echoTailMs: 500,
  silenceMs: 1000,
  prerollMs: 1000,
  turnMaxMs: 60_000,
  idleMs: 30_000,
} as const;

export const VOICE_TALK_FILLERS = new Set(['uh', 'uhm', 'um', 'umm', 'hm', 'hmm', 'mm', 'mhm', 'ah', 'eh', 'er', 'oh', 'ã', 'ãh', 'hã', 'éh', 'hum']);
