import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { botQuestionFind } from './bot-question.utils';
import { BOT_SECRET } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { TaskId } from '@earendil-works/pi-durable';

export async function botActionSecret(deps: BotTypes.BotServiceDeps, { questionId, value, scope, ...params }: BotTypes.BotSecretAnswerParams): Promise<void> {
  const question = botQuestionFind(deps, params, questionId);

  if (!question?.secret) {
    throw new Errors.NOT_FOUND({ resource: 'question', resourceId: questionId });
  }

  if (value !== null) {
    await deps.secrets.save({
      ...params,
      ...question.secret,
      value,
      scope,
    });
  }

  const { harness } = await botOpen(deps, params);

  await harness.commit(async (tx) => {
    // SAFETY: question ids are the task ids of the bot's own pending bot_secret calls, checked against the waiting question above.
    const doc = await tx.doc(BOT_SECRET, questionId as TaskId);

    if (doc.request?.status === 'pending') {
      doc.request = { ...doc.request, status: value === null ? 'skipped' : 'saved' };
    }
  }, BACKGROUND_CONTEXT);
}
