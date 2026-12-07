import { Type } from 'typebox';
import { z } from 'zod';
import type { ModelService } from './model.types';
import type * as ContractsTypes from '@miolo/contracts';

export const imageToolInput = z.object({
  prompt: z.string().trim().min(1).max(4000).describe('The full description of the picture to make, or of the change to make to the given pictures'),
  pictures: z.array(z.string().min(1).max(500)).max(4).default([])
    .describe('Paths in your folder of pictures to edit or to start from, such as an attachment the owner sent; empty to make a new picture'),
}).strict();

export const imageToolParameters = Type.Unsafe<z.input<typeof imageToolInput>>(z.toJSONSchema(imageToolInput, { io: 'input' }));

export const imageB64Response = z.object({ data: z.array(z.object({ b64_json: z.string() })).min(1) });

export const imageGeminiResponse = z.object({
  candidates: z.array(z.object({
    content: z.object({ parts: z.array(z.object({ inlineData: z.object({ mimeType: z.string(), data: z.string() }).optional() })).default([]) }).optional(),
  })).default([]),
});

export const imageChatGptEvent = z.string().transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The event is not JSON' });

    return z.NEVER;
  }
}).pipe(z.object({
  type: z.string(),
  item: z.object({ type: z.string(), result: z.string().nullish() }).optional(),
  response: z.object({ error: z.object({ message: z.string() }).nullish() }).optional(),
  message: z.string().optional(),
}));

export interface ImageDeps {
  models: ModelService;
  dir: string;
  botId: string;
  choice: ContractsTypes.BotImages;
}

export interface ImageGrokPicture {
  url: string;
  type: 'image_url';
}

export interface ImageGrokBody {
  model: string;
  prompt: string;
  response_format: 'b64_json';
  image?: ImageGrokPicture;
  images?: ImageGrokPicture[];
}

export interface ImagePicture {
  data: Buffer;
  mediaType: string;
}

export interface ImageRequest {
  prompt: string;
  pictures: ImagePicture[];
}

export type ImageMade = { kind: 'picture'; picture: ImagePicture } | { kind: 'failed'; reason: string };

export type ImageResult = { kind: 'picture'; picture: ImagePicture; source: ContractsTypes.BotImageSource } | { kind: 'failed'; reason: string };

export type ImageSourcePick = { kind: 'source'; source: ContractsTypes.BotImageSource } | { kind: 'failed'; reason: string };
