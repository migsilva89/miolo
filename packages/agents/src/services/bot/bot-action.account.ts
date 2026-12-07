import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { botQuestionFind } from './bot-question.utils';
import { BOT_ACCOUNT } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { TaskId } from '@earendil-works/pi-durable';

export async function botActionAccount(deps: BotTypes.BotServiceDeps, { questionId, accountId, ...params }: BotTypes.BotAccountAnswerParams): Promise<void> {
  const question = botQuestionFind(deps, params, questionId);

  if (!question?.account) {
    throw new Errors.NOT_FOUND({ resource: 'question', resourceId: questionId });
  }

  if (accountId !== null && !deps.accounts.list().some((item) => item.id === accountId)) {
    throw new Errors.NOT_FOUND({ resource: 'account', resourceId: accountId });
  }

  const { harness } = await botOpen(deps, params);

  await harness.commit(async (tx) => {
    // SAFETY: question ids are the task ids of the bot's own pending account_connect calls, checked against the waiting question above.
    const doc = await tx.doc(BOT_ACCOUNT, questionId as TaskId);

    if (doc.request?.status === 'pending') {
      doc.request = { ...doc.request, status: accountId === null ? 'skipped' : 'connected', accountId };
    }
  }, BACKGROUND_CONTEXT);
}
