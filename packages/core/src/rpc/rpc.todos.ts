import { authedRouter } from './rpc.procedures';

export const todos = {
  list: authedRouter.todos.list.handler(async ({ context, input }) => context.bots.queries.todos(input)),
  all: authedRouter.todos.all.handler(async ({ context, input }) => context.bots.queries.todosAll(input)),
  create: authedRouter.todos.create.handler(async ({ context, input }) => context.bots.actions.todoCreate(input)),
  update: authedRouter.todos.update.handler(async ({ context, input }) => context.bots.actions.todoUpdate(input)),
  reorder: authedRouter.todos.reorder.handler(async ({ context, input }) => context.bots.actions.todoReorder(input)),
  remove: authedRouter.todos.remove.handler(async ({ context, input }) => context.bots.actions.todoRemove(input)),
};
