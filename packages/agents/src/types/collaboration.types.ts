import { Type } from 'typebox';
import { z } from 'zod';
import type * as BotTypes from './bot.types';
import type { Context } from '@earendil-works/chord/context';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export const collaborationDeliveryTarget = z.object({
  recipientConversationId: z.number(),
  recipientName: z.string(),
  threadName: z.string().nullable().default(null),
});

export const collaborationShown = z.object({ from: z.string(), text: z.string() });

export const collaborationHops = z.object({ hops: z.number().int().nonnegative() });

export interface CollaborationBot {
  id: string;
  name: string;
  space: string;
  threads: { thread: string; name: string; lastAt: string }[];
}

export interface CollaborationDeps {
  bots: BotTypes.BotServiceDeps;
  target: BotTypes.BotTarget;
  open: () => Pick<BotTypes.BotOpen, 'conversation'>;
  harness: (params: BotTypes.BotTargetParams) => Promise<PiDurableTypes.Harness>;
}

export interface CollaborationDeliveryInput extends PiDurableTypes.JsonObject {
  requestId: string;
  hops: number;
  maxHops: number;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  recipientConversationId: PiDurableTypes.ConversationId;
  message: string;
  mode: 'ask' | 'send';
  threadName: string | null;
}

export type CollaborationResult =
  | { status: 'answered'; answerId: PiDurableTypes.EntryId; text: string }
  | { status: 'unanswered'; reason: string };

export type CollaborationDeliveryState =
  | { phase: 'deliver' }
  | { phase: 'report'; result: CollaborationResult; report: string | null };

export interface CollaborationToolDeps extends CollaborationDeps {
  delivery: PiDurableTypes.Task<CollaborationDeliveryInput, CollaborationDeliveryState, CollaborationResult, object>;
}

export interface CollaborationSendParams {
  botId: string;
  message: string;
  mode: 'ask' | 'send';
  context?: 'existing' | 'private';
  thread?: string;
  title?: string;
}

export interface CollaborationContextParams {
  context: Context;
}

export interface CollaborationSendCall extends CollaborationContextParams {
  input: CollaborationSendParams;
  api: PiDurableTypes.ToolExecutionApi;
}

export interface CollaborationNotifyCall extends CollaborationContextParams {
  input: { message: string };
  api: PiDurableTypes.ToolExecutionApi;
}

export interface CollaborationHarnessDeps {
  harness: PiDurableTypes.Harness;
}

export interface CollaborationTargetParams extends CollaborationContextParams {
  mainConversationId: PiDurableTypes.ConversationId;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  target: 'existing' | 'private';
  thread: number | null;
  title: string;
  requestId: string;
}

export type CollaborationTargetResult =
  | { refusal: string; archived?: number }
  | { refusal: null; conversationId: PiDurableTypes.ConversationId; threadName: string | null; isJoined: boolean };

export interface CollaborationDeliverParams extends CollaborationContextParams {
  taskId: number;
  input: CollaborationDeliveryInput;
  startedAt: number;
  placed: () => void;
}

export interface CollaborationNoteParams extends CollaborationContextParams {
  taskId: number;
  input: CollaborationDeliveryInput;
  result: CollaborationResult;
}

export const collaborationTalkNoteData = z.object({
  deliveryId: z.string(),
  conversationId: z.number(),
  fromId: z.string(),
  fromName: z.string(),
  toId: z.string(),
  toName: z.string(),
  asked: z.string(),
  answer: z.string().nullable(),
  threadName: z.string().nullable().default(null),
});

export interface CollaborationRecipientParams {
  senderId: string;
  recipientId: string;
  hops: number;
}

export interface CollaborationPrivateBinding extends PiDurableTypes.JsonObject {
  conversationId: PiDurableTypes.ConversationId | null;
}

export interface CollaborationPrivateContext extends PiDurableTypes.JsonObject {
  senderId: string | null;
  senderName: string | null;
  createdAt: number | null;
}

export interface CollaborationThread extends PiDurableTypes.JsonObject {
  senderId: string;
  senderName: string;
  name: string;
  createdAt: number;
  lastAt: number;
  archivedAt: number | null;
  requestId: string | null;
}

export interface CollaborationThreads extends PiDurableTypes.JsonObject {
  threads: Record<string, CollaborationThread>;
  migrated: boolean;
  tidied: boolean;
}

export interface CollaborationThreadLink extends PiDurableTypes.JsonObject {
  recipientId: string;
  recipientName: string;
  conversationId: number;
  name: string;
  lastAt: number;
  archivedAt: number | null;
}

export interface CollaborationThreadLinks extends PiDurableTypes.JsonObject {
  links: Record<string, CollaborationThreadLink>;
  tidied: boolean;
}

export const collaborationRead = z.object({
  botId: z.string().min(1).max(256).describe('The bot ID from bot_list.'),
  thread: z.string().trim().min(1).max(300).describe('The conversation to read, as the owner named it, e.g. "Finance/t-845", or one of your threads with that bot.'),
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z.record(z.string(), z.json()).optional(),
  around: z.number().int().positive().optional().describe('An entryId from an earlier page: read the messages around it'),
}).strict();

export const collaborationReadParameters = Type.Unsafe<z.infer<typeof collaborationRead>>(z.toJSONSchema(collaborationRead));

export interface CollaborationReadCall extends CollaborationContextParams {
  input: z.infer<typeof collaborationRead>;
  api: PiDurableTypes.ToolExecutionApi;
}

export interface CollaborationThreadsCall extends CollaborationContextParams {
  input: { botId?: string };
  api: PiDurableTypes.ToolExecutionApi;
}

export interface CollaborationStore extends PiDurableTypes.JsonObject {
  storeId: string | null;
}

export interface CollaborationCall extends PiDurableTypes.JsonObject {
  deliveryId: PiDurableTypes.TaskId<CollaborationResult> | null;
}

export type CollaborationEntriesRead = (cursor?: PiDurableTypes.Cursor) => Promise<PiDurableTypes.Page<PiDurableTypes.EntryRecord, PiDurableTypes.Cursor>>;

export interface CollaborationInputScan {
  cursor?: PiDurableTypes.Cursor;
  isOwnerAnswerInput?: boolean;
}

export interface CollaborationTalkNoteParams {
  senderName: string;
  threadName: string | null;
  message: string;
  answer: string | null;
  at: number;
}

export interface CollaborationTidyItem {
  thread: { lastAt: number; archivedAt: number | null };
  group: string;
}

export type CollaborationDraft = Extract<PiDurableTypes.SubmissionDraft, { type: 'input' }>;

export interface CollaborationBotsParams {
  senderId: string;
  api: PiDurableTypes.ToolExecutionApi;
  context: Context;
}
