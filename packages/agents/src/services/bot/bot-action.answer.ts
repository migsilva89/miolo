import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { botQuestionFind } from './bot-question.utils';
import { BOT_ALWAYS_GROUPS, BOT_APPROVAL } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { TaskId } from '@earendil-works/pi-durable';

export async function botActionAnswer(deps: BotTypes.BotServiceDeps, { questionId, answer, ...params }: BotTypes.BotAnswerParams): Promise<void> {
  if (!botQuestionFind(deps, params, questionId)) {
    throw new Errors.NOT_FOUND({ resource: 'question', resourceId: questionId });
  }

  const { harness } = await botOpen(deps, params);

  const toolName = await harness.commit(async (tx) => {
    // SAFETY: question ids are the task ids of the bot's own pending tool calls, checked against the waiting question above.
    const doc = await tx.doc(BOT_APPROVAL, questionId as TaskId);

    if (doc.approval?.status !== 'pending') {
      return null;
    }

    const now = Date.now();
    const answered = answer === 'no' ? 'denied' : 'allowed';
    const status = doc.approval.expiresAt <= now ? 'expired' : answered;

    doc.approval = { ...doc.approval, status, answeredAt: now };

    return status === 'allowed' ? doc.approval.toolName : null;
  }, BACKGROUND_CONTEXT);

  if (answer === 'always' && toolName) {
    deps.allowAlways({ ...params, toolNames: BOT_ALWAYS_GROUPS.find((group) => group.includes(toolName)) ?? [toolName] });
  }
}
