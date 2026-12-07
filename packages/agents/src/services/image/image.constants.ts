export const IMAGE_TOOL = 'image_create';

export const IMAGE_TIMEOUT_MS = 120_000;

export const IMAGE_SOURCE_NAMES = {
  'openai-codex': 'ChatGPT',
  xai: 'Grok',
  openrouter: 'OpenRouter',
  openai: 'OpenAI',
  google: 'Gemini',
} as const;

export const IMAGE_OPENROUTER_MODEL = 'google/gemini-3.1-flash-image';

export const IMAGE_OPENAI = {
  url: 'https://api.openai.com/v1/images',
  model: 'gpt-image-2',
} as const;

export const IMAGE_GEMINI = {
  url: 'https://generativelanguage.googleapis.com/v1beta/models',
  model: 'gemini-3.1-flash-image',
} as const;

export const IMAGE_CHATGPT = {
  url: 'https://chatgpt.com/backend-api/codex/responses',
  instructions: 'Make the picture the user describes with the image_generation tool. When pictures are given, change them as asked.',
} as const;

export const IMAGE_GROK = {
  url: 'https://api.x.ai/v1/images',
  model: 'grok-imagine-image-2.0',
} as const;

export const IMAGE_PROMPT = [
  '# Pictures',
  `When the owner asks for a picture, a logo, an illustration, or a change to a picture, use ${IMAGE_TOOL}.`,
  'Describe the picture fully in the prompt: subject, style, colours, framing, any text in it. To change a picture, pass its path in pictures.',
  'The picture shows to the owner under your reply by itself. Never paste its data into your reply.',
].join('\n');

export const IMAGE_NONE = 'No connected account can make pictures. The owner can sign in to ChatGPT or Grok, or add an OpenRouter, OpenAI or Gemini key, in Settings → AI.';
