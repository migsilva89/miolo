import type * as PiTypes from '@earendil-works/pi-durable';

export interface PinDocument extends PiTypes.JsonObject {
  pins: number[];
}

export interface PinSetParams {
  conversationId: PiTypes.ConversationId;
  entryId: number;
  isPinned: boolean;
}
