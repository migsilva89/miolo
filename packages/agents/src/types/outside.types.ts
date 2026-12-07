import type { BotTargetParams } from './bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { OutsideWaitResult } from '@miolo/contracts';

export type OutsideResult = Pick<OutsideWaitResult, 'text'> & { status: 'answered' | 'unanswered' };

export interface OutsideDelivery {
  target: BotTargetParams;
  agent: string;
  conversationId: number;
  result: Promise<OutsideResult>;
  settled: OutsideResult | null;
}

export interface OutsideConversationsDocument extends PiDurableTypes.JsonObject {
  chats: Record<string, number>;
}

export interface OutsideTargetParams extends BotTargetParams {
  agent: string;
}

export interface OutsideSendParams extends OutsideTargetParams {
  message: string;
}

export interface OutsideReadParams extends OutsideTargetParams {
  last: number;
}
