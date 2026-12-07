import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { routineToolsExtension } from '../routine/routine-tool.utils';
import { makeRoutineService } from '../routine/routine.service';
import { makeTodoExtensionService } from '../todo/todo-extension.service';
import { todoToolsExtension } from '../todo/todo-tool.utils';
import { makeTodoService } from '../todo/todo.service';
import { botConversationOthers } from './bot-conversation.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as RoutineTypes from '../../types/routine.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type * as ContractsTypes from '@miolo/contracts';

export function botPlansOpen(harness: PiDurableTypes.Harness, task: RoutineTypes.RoutineTask, { instanceId, botId }: BotTypes.BotTarget) {
  const routines = makeRoutineService({
    harness,
    task,
    instanceId,
  });

  const todos = makeTodoService({ harness });

  return {
    routines,
    routineTools: routineToolsExtension({ routines, bot: { instanceId, botId } }),
    todos,
    todoTools: todoToolsExtension(todos),
    todoPrompt: makeTodoExtensionService(todos, async (conversationId) => botConversationOthers(harness, conversationId)),
  };
}

export async function botPlansRead({ conversation, routines, todos }: BotTypes.BotOpen): Promise<ContractsTypes.TodoPlans> {
  const conversationId = conversation.id;

  return {
    routines: (await routines.queries.list({ conversationId }, BACKGROUND_CONTEXT))
      .map(({ name, prompt, schedule, isEnabled, createdBy }) => ({ name, prompt, schedule, isEnabled, createdBy })),
    todos: (await todos.queries.list({ conversationId }, BACKGROUND_CONTEXT))
      .map(({ title, isDone, createdBy }) => ({ title, isDone, createdBy })),
  };
}

export async function botPlansWrite(
  { conversation, routines, todos }: BotTypes.BotOpen,
  params: BotTypes.BotTargetParams,
  plans: ContractsTypes.TodoPlans,
): Promise<void> {
  const conversationId = conversation.id;

  await plans.routines.reduce(async (previous, { name, prompt, schedule, isEnabled, createdBy }) => {
    await previous;
    await routines.actions.create({
      ...params,
      name,
      prompt,
      schedule,
      isEnabled,
      conversationId,
      createdBy: createdBy ?? 'owner',
    }, BACKGROUND_CONTEXT);
  }, Promise.resolve());

  await plans.todos.reduce(async (previous, { title, isDone, createdBy }) => {
    await previous;

    const created = await todos.actions.create({
      conversationId,
      title,
      createdBy: createdBy ?? 'owner',
    }, BACKGROUND_CONTEXT);

    if (isDone) {
      await todos.actions.update({
        conversationId,
        todoId: created.id,
        isDone,
      }, BACKGROUND_CONTEXT);
    }
  }, Promise.resolve());
}
