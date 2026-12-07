import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { browserTakeoverDocument } from './browser.constants';
import type { BrowserContinueParams } from '../../types/browser.types';
import type { TaskId } from '@earendil-works/pi-durable';

export async function browserActionContinue({ harness, conversationId, questionId }: BrowserContinueParams) {
  await harness.commit(async (tx) => {
    // SAFETY: the visible takeover question is checked against this bot and conversation before this action runs.
    const doc = await tx.doc(browserTakeoverDocument, questionId as TaskId);

    if (doc.takeover?.conversationId !== conversationId || doc.takeover.status !== 'pending') {
      throw new Errors.NOT_FOUND({ resource: 'question', resourceId: questionId });
    }

    doc.takeover = { ...doc.takeover, status: 'continued' };
  }, BACKGROUND_CONTEXT);
}
