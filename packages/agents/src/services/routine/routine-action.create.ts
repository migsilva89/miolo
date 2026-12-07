import { match, P } from 'ts-pattern';
import { routineScheduleNextRunAt } from './routine-schedule.utils';
import { routineDocument } from './routine.constants';
import { routineCopy } from './routine.utils';
import type * as RoutineTypes from '../../types/routine.types';

export async function routineActionCreate(
  { harness, task, instanceId }: RoutineTypes.RoutineServiceDeps,
  { context, conversationId, id: givenId, ...params }: RoutineTypes.RoutineCreateParams & RoutineTypes.RoutineContextParams,
) {
  const now = Date.now();
  const nextRunAt = routineScheduleNextRunAt(params.schedule, now);
  const id = givenId ?? crypto.randomUUID();

  const result = await harness.commit(async (tx) => {
    const doc = await tx.doc(routineDocument, conversationId);

    return match(doc.routines[id])
      .with(P.nonNullable, (existing) => routineCopy(existing, instanceId))
      .otherwise(async () => {
        const taskId = await tx.createTask(task, { routineId: id }, {
          conversationId,
          ownership: { kind: 'conversation' },
          background: true,
        });

        const record: RoutineTypes.RoutineRecord = {
          ...params,
          id,
          taskId,
          revision: 0,
          scheduleRevision: 0,
          occurrence: 0,
          createdAt: now,
          updatedAt: now,
          nextRunAt: match(params.isEnabled).with(true, () => nextRunAt).with(false, () => null).exhaustive(),
          runRequestedAt: null,
          lastRun: null,
        };

        doc.routines[id] = record;

        return routineCopy(record, instanceId);
      });
  }, context);

  harness.resume();

  return result;
}
