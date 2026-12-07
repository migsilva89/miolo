import { z } from 'zod';
import type * as PiTypes from '@earendil-works/pi-durable';
import type { BrowserAction, BrowserJob, BrowserResult } from '@miolo/contracts';

export interface BrowserOutcome {
  result: BrowserResult | null;
  error: string | null;
}

export interface BrowserPending {
  resolve: (outcome: BrowserOutcome) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface BrowserServiceDeps {
  jobs: EventTarget;
  pending: Map<string, BrowserPending>;
  watchers: { count: number };
}

export interface BrowserRunParams {
  instanceId: string;
  botId: string;
  botName: string;
  tab: string | null;
  input: BrowserAction;
}

export interface BrowserWatchParams {
  signal?: AbortSignal;
}

export type BrowserJobEvent = CustomEvent<BrowserJob>;

export const browserOpened = z.object({ tab: z.string() });

export const browserHeldTab = z.object({ tab: z.string(), address: z.string() });

export interface BrowserTakeoverRecord extends PiTypes.JsonObject {
  id: number;
  conversationId: number;
  reason: string;
  status: 'pending' | 'continued' | 'expired' | 'cancelled';
  expiresAt: number;
}

export interface BrowserTakeoverDocument extends PiTypes.JsonObject {
  takeover: BrowserTakeoverRecord | null;
}

export interface BrowserContinueParams {
  harness: PiTypes.Harness;
  conversationId: PiTypes.ConversationId;
  questionId: number;
}
