import { BOT_IMAGE_SOURCES } from '@miolo/contracts';
import { match } from 'ts-pattern';
import { imageB64Response, imageChatGptEvent, imageGeminiResponse } from '../../types/image.types';
import { providerCodexToken } from '../../types/provider.types';
import { IMAGE_CHATGPT, IMAGE_GEMINI, IMAGE_GROK, IMAGE_NONE, IMAGE_OPENAI, IMAGE_OPENROUTER_MODEL, IMAGE_SOURCE_NAMES, IMAGE_TIMEOUT_MS } from './image.constants';
import type * as ImageTypes from '../../types/image.types';
import type * as ModelTypes from '../../types/model.types';
import type * as ContractsTypes from '@miolo/contracts';

export function imageCanMake(runtime: ModelTypes.ModelService['runtime'], providerId: string): boolean {
  const source = BOT_IMAGE_SOURCES.find((id) => id === providerId);

  if (!source || !runtime.getProviderAuthStatus(source).configured) {
    return false;
  }

  return match(source)
    .with('openai-codex', () => runtime.isUsingOAuth(source))
    .with('openai', 'google', () => !runtime.isUsingOAuth(source))
    .with('xai', 'openrouter', () => true)
    .exhaustive();
}

export async function imageMake(deps: ImageTypes.ImageDeps, request: ImageTypes.ImageRequest): Promise<ImageTypes.ImageResult> {
  const pick = imageSourcePick(deps);

  if (pick.kind === 'failed') {
    return pick;
  }

  const { source } = pick;
  const name = IMAGE_SOURCE_NAMES[source];

  try {
    const picture: ImageTypes.ImageMade = await match(source)
      .with('openai-codex', async () => imageChatGpt(deps, request))
      .with('xai', async () => imageGrok(deps, request))
      .with('openrouter', async () => imageOpenRouter(deps, request))
      .with('openai', async () => imageOpenAi(deps, request))
      .with('google', async () => imageGemini(deps, request))
      .exhaustive();

    return picture.kind === 'failed' ? { kind: 'failed', reason: `${name}: ${picture.reason}` } : { kind: 'picture', picture: picture.picture, source };
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';

    return { kind: 'failed', reason: timedOut ? `${name} took too long to make the picture.` : `${name} could not be reached.` };
  }
}

function imageSourcePick(deps: ImageTypes.ImageDeps): ImageTypes.ImageSourcePick {
  const { runtime } = deps.models;

  if (deps.choice !== 'auto') {
    return imageCanMake(runtime, deps.choice)
      ? { kind: 'source', source: deps.choice }
      : { kind: 'failed', reason: `This bot makes pictures with ${IMAGE_SOURCE_NAMES[deps.choice]}, which is not connected. The owner can connect it in Settings → AI, or change "Images with" in the bot's settings.` };
  }

  const source = BOT_IMAGE_SOURCES.find((id) => imageCanMake(runtime, id));

  return source ? { kind: 'source', source } : { kind: 'failed', reason: IMAGE_NONE };
}

async function imageKey(deps: ImageTypes.ImageDeps, source: ContractsTypes.BotImageSource): Promise<string | undefined> {
  return (await deps.models.runtime.getAuth(source))?.auth.apiKey;
}

function imageDataUrl(picture: ImageTypes.ImagePicture): string {
  return `data:${picture.mediaType};base64,${picture.data.toString('base64')}`;
}

async function imageChatGpt(deps: ImageTypes.ImageDeps, { prompt, pictures }: ImageTypes.ImageRequest): Promise<ImageTypes.ImageMade> {
  const token = await imageKey(deps, 'openai-codex');
  const account = token ? imageChatGptAccount(token) : null;
  const model = deps.models.runtime.getModels('openai-codex').map((item) => item.id).sort((left, right) => right.localeCompare(left, 'en', { numeric: true })).at(0);

  if (!token || !account || !model) {
    return { kind: 'failed', reason: 'the ChatGPT sign-in could not be read. Sign in again in Settings → AI.' };
  }

  const response = await fetch(IMAGE_CHATGPT.url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'chatgpt-account-id': account,
      'OpenAI-Beta': 'responses=experimental',
      'originator': 'pi',
      'accept': 'text/event-stream',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      store: false,
      stream: true,
      instructions: IMAGE_CHATGPT.instructions,
      input: [{
        role: 'user',
        content: [{ type: 'input_text', text: prompt }, ...pictures.map((picture) => ({ type: 'input_image', image_url: imageDataUrl(picture) }))],
      }],
      tools: [{ type: 'image_generation' }],
      tool_choice: { type: 'image_generation' },
    }),
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
  });

  if (!response.ok) {
    return { kind: 'failed', reason: imageRefusal(response.status, ' The ChatGPT plan may have used its pictures for now.') };
  }

  const events = (await response.text()).split('\n')
    .filter((line) => line.startsWith('data: '))
    .flatMap((line) => {
      const parsed = imageChatGptEvent.safeParse(line.slice(6));

      return parsed.success ? [parsed.data] : [];
    });

  const made = events.find((event) => event.type === 'response.output_item.done' && event.item?.type === 'image_generation_call' && event.item.result)?.item?.result;
  const refused = events.find((event) => event.type === 'response.failed' || event.type === 'error');

  return made
    ? { kind: 'picture', picture: { data: Buffer.from(made, 'base64'), mediaType: 'image/png' } }
    : { kind: 'failed', reason: refused?.response?.error?.message ?? refused?.message ?? 'no picture came back. The request may have been refused.' };
}

function imageChatGptAccount(token: string): string | null {
  const claims = providerCodexToken.safeParse(token.split('.')[1] ?? '');

  return claims.success ? claims.data['https://api.openai.com/auth'].chatgpt_account_id : null;
}

async function imageGrok(deps: ImageTypes.ImageDeps, { prompt, pictures }: ImageTypes.ImageRequest): Promise<ImageTypes.ImageMade> {
  const key = await imageKey(deps, 'xai');

  if (!key) {
    return { kind: 'failed', reason: 'the Grok sign-in could not be read. Sign in again in Settings → AI.' };
  }

  const images = pictures.map((picture): ImageTypes.ImageGrokPicture => ({ url: imageDataUrl(picture), type: 'image_url' }));
  const body: ImageTypes.ImageGrokBody = { model: IMAGE_GROK.model, prompt, response_format: 'b64_json' };

  if (images.length === 1) {
    body.image = images[0];
  } else if (images.length > 1) {
    body.images = images;
  }

  const response = await fetch(`${IMAGE_GROK.url}/${images.length > 0 ? 'edits' : 'generations'}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
  });

  return imageB64Read(response, ' The Grok plan may not include pictures through the API.');
}

async function imageOpenRouter(deps: ImageTypes.ImageDeps, { prompt, pictures }: ImageTypes.ImageRequest): Promise<ImageTypes.ImageMade> {
  const { runtime } = deps.models;
  const model = runtime.getModelOfType('image', 'openrouter', IMAGE_OPENROUTER_MODEL);

  if (!model) {
    return { kind: 'failed', reason: `the model ${IMAGE_OPENROUTER_MODEL} is not available.` };
  }

  const reply = await runtime.generateImages(model, {
    input: [{ type: 'text', text: prompt }, ...pictures.map((picture) => ({ type: 'image' as const, data: picture.data.toString('base64'), mimeType: picture.mediaType }))],
  }, { signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });

  const made = reply.output.find((part) => part.type === 'image');

  return made?.type === 'image'
    ? { kind: 'picture', picture: { data: Buffer.from(made.data, 'base64'), mediaType: made.mimeType } }
    : { kind: 'failed', reason: reply.errorMessage ?? 'no picture came back.' };
}

async function imageOpenAi(deps: ImageTypes.ImageDeps, { prompt, pictures }: ImageTypes.ImageRequest): Promise<ImageTypes.ImageMade> {
  const key = await imageKey(deps, 'openai');

  if (!key) {
    return { kind: 'failed', reason: 'no key.' };
  }

  const headers = { Authorization: `Bearer ${key}` };
  const signal = AbortSignal.timeout(IMAGE_TIMEOUT_MS);

  const imageOpenAiForm = () => {
    const form = new FormData();

    form.set('model', IMAGE_OPENAI.model);
    form.set('prompt', prompt);
    pictures.forEach((picture, index) => form.append('image[]', new Blob([new Uint8Array(picture.data)], { type: picture.mediaType }), `picture-${index}`));

    return form;
  };

  const response = pictures.length > 0
    ? await fetch(`${IMAGE_OPENAI.url}/edits`, {
      method: 'POST',
      headers,
      body: imageOpenAiForm(),
      signal,
    })
    : await fetch(`${IMAGE_OPENAI.url}/generations`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: IMAGE_OPENAI.model, prompt }),
      signal,
    });

  return imageB64Read(response, '');
}

async function imageB64Read(response: Response, limitNote: string): Promise<ImageTypes.ImageMade> {
  if (!response.ok) {
    return { kind: 'failed', reason: imageRefusal(response.status, limitNote) };
  }

  const parsed = imageB64Response.safeParse(await response.json());

  return parsed.success
    ? { kind: 'picture', picture: { data: Buffer.from(parsed.data.data[0]?.b64_json ?? '', 'base64'), mediaType: 'image/png' } }
    : { kind: 'failed', reason: 'the answer could not be read.' };
}

async function imageGemini(deps: ImageTypes.ImageDeps, { prompt, pictures }: ImageTypes.ImageRequest): Promise<ImageTypes.ImageMade> {
  const key = await imageKey(deps, 'google');

  if (!key) {
    return { kind: 'failed', reason: 'no key.' };
  }

  const response = await fetch(`${IMAGE_GEMINI.url}/${IMAGE_GEMINI.model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, ...pictures.map((picture) => ({ inline_data: { mime_type: picture.mediaType, data: picture.data.toString('base64') } }))] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    }),
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
  });

  if (!response.ok) {
    return { kind: 'failed', reason: imageRefusal(response.status, ' Free Gemini keys do not.') };
  }

  const parsed = imageGeminiResponse.safeParse(await response.json());
  const made = parsed.success ? parsed.data.candidates[0]?.content?.parts.find((part) => part.inlineData)?.inlineData : undefined;

  return made
    ? { kind: 'picture', picture: { data: Buffer.from(made.data, 'base64'), mediaType: made.mimeType } }
    : { kind: 'failed', reason: 'no picture came back. The request may have been refused.' };
}

function imageRefusal(status: number, limitNote: string): string {
  return match(status)
    .with(400, () => 'the request was refused (it may break the service\'s rules, or a picture could not be read).')
    .with(401, 403, () => 'the sign-in or key was refused.')
    .with(429, () => `the account has reached its limit, or its plan does not include pictures.${limitNote}`)
    .otherwise(() => `the service answered with an error (${status}).`);
}
