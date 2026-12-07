import { todoDocument } from './todo.constants';
import { todoCopy, todoGet } from './todo.utils';
import type { TodoContextParams, TodoServiceDeps, TodoTargetParams } from '../../types/todo.types';

export async function todoActionRemove({ harness }: TodoServiceDeps, params: TodoTargetParams & TodoContextParams) {
  return harness.commit(async (tx) => {
    const doc = await tx.doc(todoDocument, params.conversationId);
    const record = todoCopy(todoGet(doc, params.todoId));

    doc.todos = doc.todos.filter((todo) => todo.id !== params.todoId);

    return record;
  }, params.context);
}
