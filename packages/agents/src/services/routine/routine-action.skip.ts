import { Errors } from '@miolo/errors';
import { match, P } from 'ts-pattern';
import { routineScheduleNextRunAt } from './routine-schedule.utils';
import { routineDocument } from './routine.constants';
import { routineCopy, routineGet } from './routine.utils';
import type { RoutineContextParams, RoutineServiceDeps, RoutineTargetParams } from '../../types/routine.types';

export async function routineActionSkip({ harness, instanceId }: RoutineServiceDeps, { context, ...params }: RoutineTargetParams & RoutineContextParams) {
  return harness.commit(async (tx) => {
    const doc = await tx.doc(routineDocument, params.conversationId);
    const record = routineGet(doc, params.routineId);
    const now = Date.now();

    const nextRunAt = match({ isEnabled: record.isEnabled, nextRunAt: record.nextRunAt })
      .with({ isEnabled: true, nextRunAt: P.number }, ({ nextRunAt: at }) => at)
      .otherwise(() => {
        throw new Errors.CONFLICT();
      });

    match(record.schedule.kind)
      .with('once', () => {
        record.isEnabled = false;
        record.nextRunAt = null;
      })
      .otherwise(() => {
        record.nextRunAt = routineScheduleNextRunAt(record.schedule, Math.max(nextRunAt, now));
      });
    record.revision += 1;
    record.updatedAt = now;

    return routineCopy(record, instanceId);
  }, context);
}
