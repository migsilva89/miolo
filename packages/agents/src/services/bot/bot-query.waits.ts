import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { LiveDoc } from '@earendil-works/pi-durable';
import { subagentAgents } from '../subagent/subagent.constants';
import { botQuestionList } from './bot-question.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { ConversationId } from '@earendil-works/pi-durable';
import type { BotWait } from '@miolo/contracts';

export async function botQueryWaits(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<BotWait[]> {
  const asked = botQuestionList(deps, params).map(({ question, since }): BotWait => ({
    id: `question:${question.id}`,
    kind: question.kind,
    label: question.text,
    since,
    canCancel: true,
  }));

  const open = await botOpen(deps, params);

  const botQueryWaitsSince = async (conversationId: ConversationId): Promise<number> => {
    const child = await open.harness.conversation(conversationId, BACKGROUND_CONTEXT);
    const page = await child?.entries({ order: 'descending' }, 20, undefined, BACKGROUND_CONTEXT);
    const sent = page?.items.flatMap((entry) => entry.model ?? []).find((message) => message.role === 'user');

    return sent?.timestamp ?? Date.now();
  };

  const agents = (await open.harness.snapshot(subagentAgents, open.conversation.id, BACKGROUND_CONTEXT))?.agents ?? {};

  const subagents = await Promise.all(Object.entries(agents).map(async ([name, { conversationId }]): Promise<BotWait[]> => {
    const live = await open.harness.snapshot(LiveDoc, conversationId, BACKGROUND_CONTEXT);

    return live?.run === undefined ? [] : [{
      id: `subagent:${name}`,
      kind: 'subagent',
      label: `Subagent ${name}`,
      since: await botQueryWaitsSince(conversationId),
      canCancel: true,
    }];
  }));

  const routines = open.conversation.id === open.root.id ? await open.routines.queries.list({ conversationId: open.root.id }, BACKGROUND_CONTEXT) : [];

  const next = routines
    .flatMap((routine) => (routine.isEnabled && routine.nextRunAt !== null ? [{ routine, at: routine.nextRunAt }] : []))
    .reduce<{ routine: (typeof routines)[number]; at: number } | undefined>((soonest, item) => (soonest && soonest.at <= item.at ? soonest : item), undefined);

  const routine: BotWait[] = next ? [{
    id: `routine:${next.routine.id}`,
    kind: 'routine',
    label: `Routine ${next.routine.name}`,
    since: next.at,
    canCancel: true,
  }] : [];

  return [
    ...asked,
    ...subagents.flat(),
    ...routine,
  ];
}
