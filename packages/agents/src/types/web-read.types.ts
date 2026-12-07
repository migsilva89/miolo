import { Type } from 'typebox';
import { z } from 'zod';
import type { WebSearchService } from '../services/web-search/web-search.service';
import type { BotTarget } from './bot.types';
import type { ModelService } from './model.types';

export const webReadToolInput = z.object({
  url: z.string().trim().min(1).max(2_000).describe('The full http or https address of the page'),
  from: z.number().int().min(0).default(0).describe('Where to start in the page\'s text, 0 for the start; the answer says where the next part starts'),
}).strict();

export const webReadToolParameters = Type.Unsafe<z.input<typeof webReadToolInput>>(z.toJSONSchema(webReadToolInput, { io: 'input' }));

export interface WebReadPage {
  title: string;
  url: string;
  text: string;
}

export type WebReadTry = { kind: 'found'; page: WebReadPage } | { kind: 'skipped'; reason: string };

export interface WebReadOutcome {
  page: WebReadPage | null;
  reasons: string[];
}

export interface WebReadDeps {
  webSearch: WebSearchService;
  models: ModelService;
  target: BotTarget;
}

export type WebReadFetched = { kind: 'response'; response: Response; url: string } | { kind: 'refused'; reason: string };
