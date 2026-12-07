import { defineExtension, section } from '@earendil-works/pi-durable';
import { TODO_PROMPT_LIMIT } from './todo.constants';
import type { TodoOthers } from '../../types/todo.types';
import type { TodoService } from './todo.service';

export function makeTodoExtensionService(todos: TodoService, others: TodoOthers) {
  return defineExtension({
    name: 'miolo.todos',
    sections: [section('todos', async (input, context) => {
      const open = (await todos.queries.list({ conversationId: input.conversationId }, context)).filter((todo) => !todo.isDone);
      const elsewhere = await others(input.conversationId);

      if (open.length === 0 && elsewhere.length === 0) {
        return 'No open todos.';
      }

      const lines = open.slice(0, TODO_PROMPT_LIMIT).map((todo) => `#${todo.id} ${todo.title}${todo.from ? ` (from the closed tab "${todo.from}")` : ''}`);
      const hidden = open.length - lines.length;

      const away = elsewhere.length === 0 ? [] : [
        `Other tabs have open todos: ${elsewhere.map((other) => `"${other.name}" ${other.open} (conversationId ${other.id})`).join(', ')}. They belong to those chats: do not act on them here; read them with bot_todo_list and its conversationId only when the owner asks.`,
      ];

      return [...(open.length > 0 ? ['Your open todos in this tab:', ...lines] : []), ...(hidden > 0 ? [`${hidden} more; use bot_todo_list.`] : []), ...away].join('\n');
    })],
  });
}
