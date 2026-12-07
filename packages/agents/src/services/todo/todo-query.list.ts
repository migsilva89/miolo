import { todoDocument } from './todo.constants';
import { todoCopy } from './todo.utils';
import type { TodoContextParams, TodoConversationParams, TodoServiceDeps } from '../../types/todo.types';

export async function todoQueryList({ harness }: TodoServiceDeps, params: TodoConversationParams & TodoContextParams) {
  const doc = await harness.snapshot(todoDocument, params.conversationId, params.context);

  return (doc?.todos ?? []).map(todoCopy);
}
