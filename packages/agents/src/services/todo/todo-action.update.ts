import { todoDocument } from './todo.constants';
import { todoCopy, todoGet } from './todo.utils';
import type { TodoContextParams, TodoServiceDeps, TodoUpdateParams } from '../../types/todo.types';

export async function todoActionUpdate({ harness }: TodoServiceDeps, params: TodoUpdateParams & TodoContextParams) {
  return harness.commit(async (tx) => {
    const doc = await tx.doc(todoDocument, params.conversationId);
    const record = todoGet(doc, params.todoId);
    const now = Date.now();

    record.title = params.title ?? record.title;

    if (params.isDone !== undefined && params.isDone !== record.isDone) {
      record.isDone = params.isDone;
      record.doneAt = params.isDone ? now : null;
    }

    record.updatedAt = now;

    return todoCopy(record);
  }, params.context);
}
