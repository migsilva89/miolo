import { z } from 'zod';

export const routineSchedule = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('once'), runAt: z.number().int().positive().max(8_640_000_000_000_000) }),
  z.object({ kind: z.literal('interval'), minutes: z.number().int().min(1).max(525_600) }),
  z.object({
    kind: z.literal('cron'),
    expression: z.string().trim().min(1).max(120),
    timezone: z.string().trim().min(1).max(100),
  }),
]);

export const routineFields = z.object({
  name: z.string().trim().min(1).max(80),
  prompt: z.string().trim().min(1).max(8_000),
  schedule: routineSchedule,
  isEnabled: z.boolean(),
});

export const routineBot = z.object({
  instanceId: z.string(),
  botId: z.string(),
});

export const routineTarget = routineBot.extend({ routineId: z.uuid() });

export const routineCreate = routineBot.extend(routineFields.shape);

export const routineUpdate = routineTarget.extend(routineFields.partial().shape);

export const routineRun = z.object({
  occurrence: z.number().int().positive(),
  scheduledAt: z.number().int(),
  startedAt: z.number().int(),
  finishedAt: z.number().int().nullable(),
  submissionId: z.number().int().positive().nullable(),
  status: z.enum(['running', 'done', 'unanswered', 'blocked']),
  reason: z.string().nullable(),
  isQuiet: z.boolean().optional(),
});

export const routine = routineFields.extend({
  id: z.uuid(),
  instanceId: z.string(),
  botId: z.string(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  nextRunAt: z.number().int().nullable(),
  runRequestedAt: z.number().int().nullable(),
  lastRun: routineRun.nullable(),
  failures: z.number().int().nonnegative().optional(),
  pausedReason: z.string().nullable().optional(),
  createdBy: z.enum(['owner', 'bot']).optional(),
});

export const routineList = z.array(routine);

export const routineChangeResult = z.void();

export type RoutineSchedule = z.infer<typeof routineSchedule>;

export type Routine = z.infer<typeof routine>;

export type RoutineRun = z.infer<typeof routineRun>;

export type RoutineBot = z.infer<typeof routineBot>;

export type RoutineTarget = z.infer<typeof routineTarget>;

export type RoutineCreateInput = z.infer<typeof routineCreate>;

export type RoutineUpdateInput = z.infer<typeof routineUpdate>;
