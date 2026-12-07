import { browserTabInfo } from '@miolo/contracts';
import { Type } from 'typebox';
import { z } from 'zod';
import type { BrowserService } from '../services/browser/browser.service';
import type { WebSearchService } from '../services/web-search/web-search.service';
import type { BotSecrets, BotTarget } from './bot.types';
import type { BrowserOutcome } from './browser.types';
import type { ModelService } from './model.types';
import type { BrowserAction, WebSearchProvider, WebSearchSource } from '@miolo/contracts';

export const webSearchToolInput = z.object({
  query: z.string().trim().min(1).max(400).describe('What to search for, in the words a person would type into a search engine'),
  count: z.number().int().min(1).max(10).default(5).describe('How many results to return, 5 unless you need more'),
}).strict();

export const webSearchToolParameters = Type.Unsafe<z.input<typeof webSearchToolInput>>(z.toJSONSchema(webSearchToolInput, { io: 'input' }));

export const webSearchTabList = z.object({ tabs: z.array(browserTabInfo) });

export const webSearchBraveResponse = z.object({
  web: z.object({
    results: z.array(z.object({
      title: z.string(),
      url: z.string(),
      description: z.string().default(''),
    })).default([]),
  }).optional(),
});

export const webSearchTavilyResponse = z.object({
  answer: z.string().nullish(),
  results: z.array(z.object({
    title: z.string(),
    url: z.string(),
    content: z.string().default(''),
  })).default([]),
});

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface WebSearchFound {
  layer: 'model' | 'brave' | 'tavily' | 'browser';
  answer: string | null;
  results: WebSearchResult[];
}

export interface WebSearchOutcome {
  found: WebSearchFound | null;
  reasons: string[];
}

export type WebSearchTry = { kind: 'found'; found: WebSearchFound } | { kind: 'skipped'; reason: string };

export interface WebSearchQuery {
  query: string;
  count: number;
}

export interface WebSearchKeyStore {
  get: (provider: WebSearchProvider) => Promise<string | null>;
  set: (provider: WebSearchProvider, key: string) => Promise<void>;
}

export interface WebSearchServiceParams {
  keys: WebSearchKeyStore;
  source: () => WebSearchSource;
  setSource: (source: WebSearchSource) => void;
}

export interface WebSearchDeps {
  webSearch: WebSearchService;
  models: ModelService;
  secrets: BotSecrets;
  browser: BrowserService;
  target: BotTarget;
}

export type WebSearchBrowserRun = (input: BrowserAction, tab: string | null) => Promise<BrowserOutcome>;
