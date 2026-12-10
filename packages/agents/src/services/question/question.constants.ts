import { defineDoc } from '@earendil-works/pi-durable';
import type { QuestionDocument } from '../../types/question.types';

export const QUESTION_TIMEOUT_MS = 24 * 60 * 60_000;

export const QUESTION_OWNER_ANSWER = 'miolo.owner-answer';

export const questionDocument = defineDoc<QuestionDocument>({
  kind: 'miolo.question',
  version: 1,
  scope: 'task',
  initial: () => ({ question: null }),
  checkpointWhen: () => false,
});
