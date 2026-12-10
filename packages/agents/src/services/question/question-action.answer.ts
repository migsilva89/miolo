import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { QUESTION_OWNER_ANSWER, questionDocument } from './question.constants';
import type { QuestionAnswerParams } from '../../types/question.types';
import type { TaskId } from '@earendil-works/pi-durable';

export async function questionActionAnswer(params: QuestionAnswerParams) {
  await params.harness.commit(async (tx) => {
    // SAFETY: the visible pending question is checked against this bot and conversation before this action runs.
    const doc = await tx.doc(questionDocument, params.questionId as TaskId);
    const question = doc.question;

    if (!question || question.conversationId !== params.conversationId || question.status !== 'pending') {
      throw new Errors.NOT_FOUND({ resource: 'question', resourceId: params.questionId });
    }

    const answer = [...new Set(params.choices)];
    const invalid = answer.some((choice) => !question.choices.includes(choice));

    const isEmpty = answer.length === 0 && !params.other;

    if (invalid || isEmpty || (!question.isMultiSelect && answer.length > 1)) {
      throw new Errors.VALIDATION_ERROR({ fields: { choices: { message: 'Choose from the question options, or write an answer.' } } });
    }

    doc.question = { ...question, answer, other: params.other, status: 'answered' };
    await tx.appendEntry(params.conversationId, { kind: QUESTION_OWNER_ANSWER, data: { questionId: params.questionId, requestId: params.requestId ?? null } });
  }, BACKGROUND_CONTEXT);
}
