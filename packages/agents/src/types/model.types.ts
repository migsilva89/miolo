import { z } from 'zod';
import type { AssistantMessage, Context } from '@earendil-works/pi-ai';
import type { Models, ModelsSimpleStreamOptions } from '@earendil-works/pi-ai/models';
import type { ModelRuntime } from '@earendil-works/pi-coding-agent';

const modelSelection = z.object({
  provider: z.string(),
  id: z.string(),
});

export const modelRoute = z.object({
  primary: modelSelection,
  fallback: modelSelection.optional(),
});

export const modelPayload = z.looseObject({ tools: z.array(z.unknown()).optional() });

export interface ModelSearchRequest {
  selection: ModelSelection;
  systemPrompt: string;
  query: string;
  signal: AbortSignal;
  kind: 'search' | 'fetch';
  onUsage: (reply: AssistantMessage) => Promise<void>;
}

export type ModelSearchReply = { kind: 'text'; text: string } | { kind: 'skipped'; reason: string };

export interface ModelSearchTool {
  type: string;
  name?: string;
  max_uses?: number;
}

export type ModelSelection = z.infer<typeof modelSelection>;

export type ModelRoute = z.infer<typeof modelRoute>;

export interface ModelRequest {
  route: ModelRoute;
  context: Context;
  options?: ModelsSimpleStreamOptions;
}

export interface ModelService {
  runtime: ModelRuntime;
  models: Models;
  hasPi: () => boolean;
  reloadLogins: () => Promise<void>;
}

export interface ModelLogins {
  own: ModelRuntime;
  pi: ModelRuntime | null;
  modelsPath: string;
  usesPi: () => boolean;
}

export interface ModelServiceParams {
  dataDir: string;
  usesPiLogins: () => boolean;
}
