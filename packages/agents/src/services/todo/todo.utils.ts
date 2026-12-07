import { Errors } from '@miolo/errors';
import type { TodoDocument } from '../../types/todo.types';
import type { Todo } from '@miolo/contracts';

export function todoGet(doc: TodoDocument, todoId: number): Todo {
  const record = doc.todos.find((todo) => todo.id === todoId);

  if (!record) {
    throw new Errors.NOT_FOUND({ resource: 'todo', resourceId: todoId });
  }

  return record;
}

export function todoCopy(record: Todo): Todo {
  return { ...record };
}
