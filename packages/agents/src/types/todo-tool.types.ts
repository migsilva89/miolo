import { todoCreate, todoTarget, todoUpdate } from '@miolo/contracts';
import { Type } from 'typebox';
import { z } from 'zod';

export const todoToolCreate = todoCreate.omit({ instanceId: true, botId: true }).strict();
export const todoToolUpdate = todoUpdate.omit({ instanceId: true, botId: true }).strict();
export const todoToolTarget = todoTarget.omit({ instanceId: true, botId: true }).strict();

export const todoToolList = z.object({ conversationId: z.number().int().positive().optional().describe('Another tab\'s conversationId, to read its todos when the owner asks; leave out for this tab') }).strict();

export const todoToolListParameters = Type.Unsafe<z.infer<typeof todoToolList>>(z.toJSONSchema(todoToolList));

export const todoToolCreateParameters = Type.Unsafe<z.infer<typeof todoToolCreate>>(z.toJSONSchema(todoToolCreate));
export const todoToolUpdateParameters = Type.Unsafe<z.infer<typeof todoToolUpdate>>(z.toJSONSchema(todoToolUpdate));
export const todoToolTargetParameters = Type.Unsafe<z.infer<typeof todoToolTarget>>(z.toJSONSchema(todoToolTarget));
