import { z } from 'zod';

export const WEB_SEARCH_KEYS = [
  { provider: 'brave', label: 'Brave Search', name: 'BRAVE_API_KEY', host: 'api.search.brave.com' },
  { provider: 'tavily', label: 'Tavily', name: 'TAVILY_API_KEY', host: 'api.tavily.com' },
] as const;

export const webSearchProvider = z.enum(['brave', 'tavily']);

export const webSearchSource = z.enum(['model', 'brave', 'tavily']);

export const webSearchState = z.object({
  source: webSearchSource,
  keys: z.object({ brave: z.boolean(), tavily: z.boolean() }),
});

export const webSearchInput = z.object({
  source: webSearchSource,
  key: z.string().trim().min(8).max(400).optional(),
});

export const webSearchSaveResult = z.object({
  ok: z.boolean(),
  reason: z.string().nullable(),
  state: webSearchState,
});

export type WebSearchKey = (typeof WEB_SEARCH_KEYS)[number];

export type WebSearchProvider = z.infer<typeof webSearchProvider>;

export type WebSearchSource = z.infer<typeof webSearchSource>;

export type WebSearchState = z.infer<typeof webSearchState>;

export type WebSearchInput = z.infer<typeof webSearchInput>;

export type WebSearchSaveResult = z.infer<typeof webSearchSaveResult>;
