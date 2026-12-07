import { todoDocument } from './todo.constants';
import { todoCopy } from './todo.utils';
import type { TodoContextParams, TodoCreateParams, TodoServiceDeps } from '../../types/todo.types';
import type { Todo } from '@miolo/contracts';

export async function todoActionCreate({ harness }: TodoServiceDeps, params: TodoCreateParams & TodoContextParams) {
  return harness.commit(async (tx) => {
    const doc = await tx.doc(todoDocument, params.conversationId);
    const now = Date.now();

    const record: Todo = {
      id: doc.nextId, title: params.title, isDone: false, createdAt: now, updatedAt: now, doneAt: null, createdBy: params.createdBy,
    };

    doc.nextId += 1;
    doc.todos.push(record);

    return todoCopy(record);
  }, params.context);
}
