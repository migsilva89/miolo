import { Errors } from '@miolo/errors';
import { todoDocument } from './todo.constants';
import { todoCopy } from './todo.utils';
import type { TodoContextParams, TodoReorderParams, TodoServiceDeps } from '../../types/todo.types';

export async function todoActionReorder({ harness }: TodoServiceDeps, params: TodoReorderParams & TodoContextParams) {
  return harness.commit(async (tx) => {
    const doc = await tx.doc(todoDocument, params.conversationId);
    const known = new Set(doc.todos.map((todo) => todo.id));

    if (new Set(params.todoIds).size !== known.size || params.todoIds.some((id) => !known.has(id))) {
      throw new Errors.VALIDATION_ERROR({ fields: { todoIds: { message: 'Give every todo ID exactly once.' } } });
    }

    const rank = new Map(params.todoIds.map((id, index) => [id, index]));

    doc.todos.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));

    return doc.todos.map(todoCopy);
  }, params.context);
}
