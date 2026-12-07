import { z } from 'zod';
import { botTarget } from './bot.types';
import { routine, routineFields } from './routine.types';

const fields = z.object({ title: z.string().trim().min(1).max(200), isDone: z.boolean() });

export const todoCreatedBy = z.enum(['owner', 'bot']);

export const todoTarget = botTarget.extend({ todoId: z.number().int().positive() });
export const todoCreate = botTarget.extend(fields.pick({ title: true }).shape);
export const todoUpdate = todoTarget.extend(fields.partial().shape);
export const todoReorder = botTarget.extend({ todoIds: z.array(z.number().int().positive()).min(1).max(500) });

export const todo = fields.extend({
  id: z.number().int().positive(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  doneAt: z.number().int().nullable(),
  createdBy: todoCreatedBy.optional(),
  from: z.string().optional(),
});

export const todoList = z.array(todo);

export const todoGroup = z.object({
  conversationId: z.number(),
  name: z.string(),
  isRoot: z.boolean(),
  todos: todoList,
});

export const todoGroups = z.array(todoGroup);

export const todoPlans = z.object({
  routines: z.array(routineFields.extend(routine.pick({ createdBy: true }).shape)).max(500),
  todos: z.array(todo.pick({
    title: true,
    isDone: true,
    createdBy: true,
  })).max(500),
});

export type Todo = z.infer<typeof todo>;
export type TodoGroup = z.infer<typeof todoGroup>;
export type TodoCreatedBy = z.infer<typeof todoCreatedBy>;
export type TodoCreateInput = z.infer<typeof todoCreate>;
export type TodoUpdateInput = z.infer<typeof todoUpdate>;
export type TodoTarget = z.infer<typeof todoTarget>;
export type TodoReorderInput = z.infer<typeof todoReorder>;
export type TodoPlans = z.infer<typeof todoPlans>;
