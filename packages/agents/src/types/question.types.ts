import { z } from 'zod';
import type * as PiTypes from '@earendil-works/pi-durable';

export interface QuestionAnswerParams {
  harness: PiTypes.Harness;
  conversationId: PiTypes.ConversationId;
  questionId: number;
  choices: string[];
  other: string | null;
  requestId?: string;
}

export interface QuestionRecord extends PiTypes.JsonObject {
  id: number;
  conversationId: PiTypes.ConversationId;
  text: string;
  choices: string[];
  isMultiSelect: boolean;
  status: 'pending' | 'answered' | 'expired' | 'cancelled';
  answer: string[] | null;
  other: string | null;
  expiresAt: number;
}

export interface QuestionDocument extends PiTypes.JsonObject {
  question: QuestionRecord | null;
}

export const questionOwnerAnswer = z.object({ questionId: z.number(), requestId: z.string().nullable() });
