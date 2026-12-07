import { defineExtension, defineTool, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { Type } from 'typebox';
import {
  routineToolAsker,
  routineToolCreate,
  routineToolCreateParameters,
  routineToolTarget,
  routineToolTargetParameters,
  routineToolUpdate,
  routineToolUpdateParameters,
} from '../../types/routine-tool.types';
import { collaborationQueryInput } from '../collaboration/collaboration-query.input';
import { COLLABORATION } from '../collaboration/collaboration.constants';
import { ROUTINE } from './routine.constants';
import type * as RoutineTypes from '../../types/routine.types';
import type { Context } from '@earendil-works/chord/context';
import type { ToolExecutionApi } from '@earendil-works/pi-durable';

async function routineToolProposal(api: ToolExecutionApi, context: Context, tool: string, params: object) {
  const input = await collaborationQueryInput(async (cursor) => api.commit(async (tx) => tx.scanEntries({ conversationId: api.conversationId, order: 'descending' }, 50, cursor), context));
  const isFromBot = input?.kind === COLLABORATION.message || input?.kind === COLLABORATION.reply;
  const asker = isFromBot ? routineToolAsker.safeParse(input.data).data : undefined;

  if (!asker) {
    return null;
  }

  const main = await api.conversation(ROOT_CONVERSATION_ID, context);
  const text = `${asker.from} asks for ${tool} with ${JSON.stringify(params)}.`;

  await main?.submit({
    type: 'input',
    content: `[${text} Call ${tool} with exactly these arguments now: Miolo asks the owner before it runs. Then tell ${asker.from} the outcome with bot_message (botId ${asker.fromBotId}).]`,
    whenBusy: 'followUp',
    requestId: `${ROUTINE.proposal}:${api.conversationId}:${api.taskId}`,
    entry: {
      kind: ROUTINE.proposal,
      data: {
        from: asker.from,
        fromBotId: asker.fromBotId,
        hops: asker.hops,
        text,
        tool,
        params: JSON.parse(JSON.stringify(params)),
      },
    },
  }, context);

  return {
    details: { proposed: true },
    output: [{ type: 'text' as const, text: `Sent to your main chat, where the owner decides; nothing changes until they agree. Tell ${asker.from} it is waiting for the owner and that you will send the outcome.` }],
  };
}

function routineToolOutput(value: object | null) {
  return { output: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

export function routineToolsExtension({ routines, bot }: RoutineTypes.RoutineToolDeps) {
  const routineToolBot = { ...bot, conversationId: ROOT_CONVERSATION_ID };

  const list = defineTool({
    name: 'bot_routine_list',
    description: 'List your routines, schedules, enabled state and latest run. Routines always deliver to your chat.',
    parameters: Type.Object({}, { additionalProperties: false }),
    replay: 'safe',
    execute: async (_params, _api, context) => routineToolOutput(await routines.queries.list(routineToolBot, context)),
  });

  const create = defineTool({
    name: 'bot_routine_create',
    description: 'Create a routine for your chat. Use once with runAt in epoch milliseconds, interval with minutes, or five-field cron with an explicit IANA timezone. Set isEnabled to enable or pause. List routines before retrying an interrupted creation.',
    parameters: routineToolCreateParameters,
    replay: 'unsafe',
    execute: async (params, api, context) => {
      const input = routineToolCreate.parse(params);
      const proposed = await routineToolProposal(api, context, 'bot_routine_create', input);

      if (proposed) {
        return proposed;
      }

      return routineToolOutput(await routines.actions.create({
        ...input,
        ...routineToolBot,
        createdBy: 'bot',
      }, context));
    },
  });

  const update = defineTool({
    name: 'bot_routine_update',
    description: 'Edit one of your routines. Use bot_routine_list for its ID. Omitted fields stay unchanged; isEnabled false pauses and true resumes. Already claimed work finishes.',
    parameters: routineToolUpdateParameters,
    replay: 'unsafe',
    execute: async (params, api, context) => {
      const input = routineToolUpdate.parse(params);
      const proposed = await routineToolProposal(api, context, 'bot_routine_update', input);

      if (proposed) {
        return proposed;
      }

      return routineToolOutput(await routines.actions.update({ ...input, ...routineToolBot }, context));
    },
  });

  const run = defineTool({
    name: 'bot_routine_run',
    description: 'Request one run of your routine, even while paused. Returns immediately; the answer arrives as a separate turn in your chat. An active or pending occurrence conflicts. Check bot_routine_list before retrying an interrupted request.',
    parameters: routineToolTargetParameters,
    replay: 'unsafe',
    execute: async (params, _api, context) => {
      const input = routineToolTarget.parse(params);

      return routineToolOutput(await routines.actions.run({ ...input, ...routineToolBot }, context));
    },
  });

  const remove = defineTool({
    name: 'bot_routine_remove',
    description: 'Remove one of your routines by ID from bot_routine_list. Future occurrences stop; already claimed work finishes.',
    parameters: routineToolTargetParameters,
    replay: 'unsafe',
    execute: async (params, api, context) => {
      const input = routineToolTarget.parse(params);
      const proposed = await routineToolProposal(api, context, 'bot_routine_remove', input);

      if (proposed) {
        return proposed;
      }

      const target = routineToolBot;
      const removed = (await routines.queries.list(target, context)).find((routine) => routine.id === input.routineId);

      if (!removed) {
        throw new Errors.NOT_FOUND({ resource: 'routine', resourceId: input.routineId });
      }

      await routines.actions.remove({ ...input, ...target }, context);

      return routineToolOutput(removed);
    },
  });

  return defineExtension({ name: ROUTINE.tools, tools: [list, create, update, run, remove] });
}
