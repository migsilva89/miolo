import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { match, P } from 'ts-pattern';
import { botActionSubagentStop } from './bot-action.subagent-stop';
import { botToolKey } from './bot-tool.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionCancelWait(deps: BotTypes.BotServiceDeps, { waitId, ...params }: BotTypes.BotWaitCancelParams): Promise<void> {
  const [kind = '', ...rest] = waitId.split(':');
  const id = rest.join(':');

  await match(kind)
    .with('question', async () => {
      const wait = deps.questions.get(botToolKey(params))?.find((shown) => String(shown.question.id) === id);

      if (!wait) {
        throw new Errors.NOT_FOUND({ resource: 'wait', resourceId: waitId });
      }

      await wait.cancel();
    })
    .with('subagent', async () => botActionSubagentStop(deps, { ...params, name: id }))
    .with('routine', async () => {
      const { root, routines } = await botOpen(deps, params);

      await routines.actions.skip({
        instanceId: params.instanceId,
        botId: params.botId,
        routineId: id,
        conversationId: root.id,
      }, BACKGROUND_CONTEXT);
    })
    .with(P.string, () => {
      throw new Errors.NOT_FOUND({ resource: 'wait', resourceId: waitId });
    })
    .exhaustive();
}
