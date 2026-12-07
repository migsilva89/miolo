import type { Context } from '@earendil-works/chord/context';
import type * as PiTypes from '@earendil-works/pi-durable';

export interface ReactionDocument extends PiTypes.JsonObject {
  reactions: Record<string, string[]>;
}

export interface ReactionSetParams {
  conversationId: PiTypes.ConversationId;
  entryId: number;
  emoji: string;
  isPresent: boolean;
}

export interface ReactionServiceDeps { harness: PiTypes.Harness; }
export type ReactionSetCall = ReactionSetParams & { context: Context };
