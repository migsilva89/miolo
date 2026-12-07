import { routineCreate, routineTarget, routineUpdate } from '@miolo/contracts';
import { Type } from 'typebox';
import { z } from 'zod';

export const routineToolProposed = z.object({ proposed: z.literal(true) });

export const routineToolAsker = z.object({
  from: z.string(),
  fromBotId: z.string(),
  hops: z.number().int().nonnegative().catch(0),
});

export const routineToolCreate = routineCreate.omit({ instanceId: true, botId: true }).strict();

export const routineToolUpdate = routineUpdate.omit({ instanceId: true, botId: true }).strict();

export const routineToolTarget = routineTarget.omit({ instanceId: true, botId: true }).strict();

export const routineToolCreateParameters = Type.Unsafe<z.infer<typeof routineToolCreate>>(z.toJSONSchema(routineToolCreate));

export const routineToolUpdateParameters = Type.Unsafe<z.infer<typeof routineToolUpdate>>(z.toJSONSchema(routineToolUpdate));

export const routineToolTargetParameters = Type.Unsafe<z.infer<typeof routineToolTarget>>(z.toJSONSchema(routineToolTarget));
