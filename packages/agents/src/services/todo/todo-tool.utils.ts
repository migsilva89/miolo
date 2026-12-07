import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { todoToolCreate, todoToolCreateParameters, todoToolList, todoToolListParameters, todoToolTarget, todoToolTargetParameters, todoToolUpdate, todoToolUpdateParameters } from '../../types/todo-tool.types';
import type { TodoService } from './todo.service';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

function todoToolOutput(value: object) {
  return { output: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

export function todoToolsExtension(todos: TodoService) {
  const list = defineTool({
    name: 'bot_todo_list',
    description: 'List your todos in this tab and their completion state, or another tab\'s with its conversationId (only when the owner asks about it).',
    parameters: todoToolListParameters,
    replay: 'safe',
    execute: async (params, api, context) => {
      const { conversationId } = todoToolList.parse(params);

      // SAFETY: a conversationId comes from the todo section of this bot's own prompt, which lists its own tabs.
      return todoToolOutput(await todos.queries.list({ conversationId: (conversationId ?? api.conversationId) as PiDurableTypes.ConversationId }, context));
    },
  });

  const create = defineTool({
    name: 'bot_todo_create',
    description: 'Add a todo to your list. List first if retrying an interrupted creation.',
    parameters: todoToolCreateParameters,
    replay: 'unsafe',
    execute: async (params, api, context) => todoToolOutput(await todos.actions.create({
      ...todoToolCreate.parse(params), conversationId: api.conversationId, createdBy: 'bot',
    }, context)),
  });

  const update = defineTool({
    name: 'bot_todo_update',
    description: 'Change the title or completion state of a todo.',
    parameters: todoToolUpdateParameters,
    replay: 'unsafe',
    execute: async (params, api, context) => todoToolOutput(await todos.actions.update({
      ...todoToolUpdate.parse(params), conversationId: api.conversationId,
    }, context)),
  });

  const remove = defineTool({
    name: 'bot_todo_remove',
    description: 'Remove a todo by its ID.',
    parameters: todoToolTargetParameters,
    replay: 'unsafe',
    execute: async (params, api, context) => todoToolOutput(await todos.actions.remove({
      ...todoToolTarget.parse(params), conversationId: api.conversationId,
    }, context)),
  });

  return defineExtension({ name: 'miolo.todo-tools', tools: [list, create, update, remove] });
}
