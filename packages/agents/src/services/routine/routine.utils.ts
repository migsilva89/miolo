import { Errors } from '@miolo/errors';
import { match, P } from 'ts-pattern';
import type { RoutineDocument, RoutineRecord } from '../../types/routine.types';
import type { Routine } from '@miolo/contracts';

export function routineGet(doc: RoutineDocument, routineId: string): RoutineRecord {
  return match(doc.routines[routineId])
    .with(P.nonNullable, (routine) => routine)
    .otherwise(() => {
      throw new Errors.NOT_FOUND({ resource: 'routine', resourceId: routineId });
    });
}

export function routineCopy(record: RoutineRecord, instanceId: string): Routine {
  const copy: Routine = {
    id: record.id,
    instanceId,
    botId: record.botId,
    name: record.name,
    prompt: record.prompt,
    schedule: { ...record.schedule },
    isEnabled: record.isEnabled,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    nextRunAt: record.nextRunAt,
    runRequestedAt: record.runRequestedAt,
    lastRun: match(record.lastRun).with(P.nonNullable, (run) => ({ ...run })).otherwise(() => null),
    failures: record.failures ?? 0,
    pausedReason: record.pausedReason ?? null,
  };

  if (record.createdBy) {
    copy.createdBy = record.createdBy;
  }

  return copy;
}
