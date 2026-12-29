import { defineTask } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { match, P } from 'ts-pattern';
import { botClockText } from '../bot/bot-clock.utils';
import { routineScheduleNextRunAt } from './routine-schedule.utils';
import { routineWait } from './routine-wait.utils';
import { ROUTINE, ROUTINE_FAILURES_TO_PAUSE, ROUTINE_NOT_FAILURES, ROUTINE_QUIET, ROUTINE_QUIET_RULE, routineDocument } from './routine.constants';
import type * as RoutineTypes from '../../types/routine.types';
import type { Context } from '@earendil-works/chord/context';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

function routineTaskScheduleNext(routine: RoutineTypes.RoutineRecord, checkpoint: RoutineTypes.RoutineDeliverState, finishedAt: number) {
  match(routine.scheduleRevision === checkpoint.scheduleRevision && routine.isEnabled
    && (!checkpoint.isManual || (routine.nextRunAt !== null && routine.nextRunAt <= finishedAt)))
    .with(true, () => {
      match(routine.schedule.kind)
        .with('once', () => {
          routine.isEnabled = false;
          routine.nextRunAt = null;
        })
        .otherwise(() => {
          routine.nextRunAt = routineScheduleNextRunAt(routine.schedule, finishedAt);
        });
    })
    .with(false, () => undefined)
    .exhaustive();
}

function routineTaskNoteOf(routine: RoutineTypes.RoutineRecord, reason: string): string | null {
  const name = routine.name ? `"${routine.name}"` : 'unnamed';
  routine.failures = (routine.failures ?? 0) + 1;

  if (routine.failures >= ROUTINE_FAILURES_TO_PAUSE && routine.isEnabled) {
    routine.isEnabled = false;
    routine.nextRunAt = null;
    routine.pausedReason = reason;
    routine.noted = reason;

    return `Routine ${name} is paused after ${routine.failures} failures in a row: ${reason}. Turn it back on in Routines once it is fixed.`;
  }

  if (routine.noted === reason) {
    return null;
  }

  routine.noted = reason;

  return `Routine ${name} did not work: ${reason}.`;
}

async function routineTaskNote(
  api: RoutineTypes.RoutineTaskRuntime,
  deps: RoutineTypes.RoutineTaskDeps,
  note: string | null,
  name: string | undefined,
  context: Context,
) {
  if (!note) {
    return;
  }

  const conversation = await api.conversation(api.conversationId, context);
  const at = api.now();

  await conversation?.submit({
    type: 'write',
    requestId: `miolo.routine-note:${api.taskId}:${at}`,
    entry: {
      kind: ROUTINE.note,
      model: [{ role: 'user', content: [{ type: 'text', text: botClockText(`Note from Miolo, not from the owner: ${note}`, at) }], timestamp: at }],
      data: { from: name ? `the routine "${name}"` : 'a routine', text: note },
    },
  }, context);

  deps.noted(api.conversationId);
}

async function routineTaskIsQuiet(api: RoutineTypes.RoutineTaskRuntime, settled: PiDurableTypes.SettledSubmissionRecord, context: Context): Promise<boolean> {
  if (settled.status !== 'done') {
    return false;
  }

  const page = await api.entries({
    minEntryId: settled.answer,
    maxEntryId: settled.answer,
    order: 'ascending',
  }, 1, undefined, context);

  const reply = page.items[0]?.model?.at(-1);
  const text = reply?.role === 'assistant' ? reply.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('') : '';

  return text.trim().toUpperCase() === ROUTINE_QUIET;
}

export const routineTaskOf = (deps: RoutineTypes.RoutineTaskDeps) => defineTask<RoutineTypes.RoutineTaskInput, RoutineTypes.RoutineTaskState, null>({
  name: ROUTINE.task,
  version: 1,
  initial: () => ({ phase: 'check' }),
  phases: {
    check: (task, api, context) => api.commit(async (tx) => {
      const doc = await tx.doc(routineDocument, api.conversationId);
      return match(doc.routines[task.input.routineId])
        .with(P.nullish, () => ({ status: 'terminal' as const, outcome: { status: 'completed' as const, result: null } }))
        .otherwise((routine) => {
          const isManual = routine.runRequestedAt !== null;
          const until = routine.runRequestedAt ?? match(routine.isEnabled).with(true, () => routine.nextRunAt).with(false, () => null).exhaustive();
          return match(until)
            .with(P.number.lte(api.now()), (scheduledAt) => {
              routine.occurrence += 1;
              routine.runRequestedAt = null;
              routine.lastRun = {
                occurrence: routine.occurrence,
                scheduledAt,
                startedAt: api.now(),
                finishedAt: null,
                submissionId: null,
                status: 'running',
                reason: null,
              };

              return {
                status: 'running' as const,
                checkpoint: { phase: 'deliver' as const, scheduleRevision: routine.scheduleRevision, occurrence: routine.occurrence, prompt: routine.prompt, name: routine.name, isManual },
              };
            })
            .otherwise(() => ({ status: 'running' as const, checkpoint: { phase: 'wait' as const, revision: routine.revision, until } }));
        });
    }, context),
    wait: async (task, api, context) => {
      await routineWait(api, task.input.routineId, task.state.checkpoint, context);
      await api.commit(() => ({ status: 'running', checkpoint: { phase: 'check' } }), context);
    },
    deliver: async (task, api, context) => {
      const checkpoint = task.state.checkpoint;
      const blocked = deps.blocked();

      if (blocked) {
        let note: string | null = null;

        await api.commit(async (tx) => {
          const doc = await tx.doc(routineDocument, api.conversationId);

          note = match(doc.routines[task.input.routineId])
            .with(P.nonNullable, (routine) => {
              const finishedAt = api.now();
              routine.lastRun = {
                occurrence: checkpoint.occurrence,
                scheduledAt: routine.lastRun?.scheduledAt ?? finishedAt,
                startedAt: routine.lastRun?.startedAt ?? finishedAt,
                finishedAt,
                submissionId: null,
                status: 'blocked',
                reason: blocked,
              };
              routineTaskScheduleNext(routine, checkpoint, finishedAt);

              return routineTaskNoteOf(routine, blocked);
            })
            .otherwise(() => null);

          return { status: 'running', checkpoint: { phase: 'check' } };
        }, context);

        await routineTaskNote(api, deps, note, checkpoint.name, context);

        return;
      }

      const conversation = match(await api.conversation(api.conversationId, context))
        .with(P.nonNullable, (value) => value)
        .otherwise(() => {
          throw new Errors.INTERNAL_ERROR({ internal: 'Routine conversation is missing from runtime storage' });
        });

      const submission = await conversation.submit({
        type: 'input',
        content: botClockText(`Your routine "${checkpoint.name ?? 'unnamed'}" is running now. Do what it asks, here and now; it already exists, so do not create or change routines unless it asks. ${ROUTINE_QUIET_RULE}\n\n${checkpoint.prompt}`, api.now()),
        whenBusy: 'followUp',
        entry: { kind: ROUTINE.message, data: { from: checkpoint.name ? `the routine "${checkpoint.name}"` : 'a routine', text: checkpoint.prompt } },
        requestId: `miolo.routine:${task.id}:${checkpoint.occurrence}`,
      }, context);

      await api.commit(async (tx) => {
        const doc = await tx.doc(routineDocument, api.conversationId);
        match(doc.routines[task.input.routineId]?.lastRun)
          .with(P.nonNullable, (run) => {
            run.submissionId = submission.id;
          })
          .otherwise(() => undefined);

        return undefined;
      }, context);
      const settled = await submission.wait(context);
      const isQuiet = await routineTaskIsQuiet(api, settled, context);

      let note: string | null = null;

      await api.commit(async (tx) => {
        const doc = await tx.doc(routineDocument, api.conversationId);

        note = match(doc.routines[task.input.routineId])
          .with(P.nonNullable, (routine) => {
            const finishedAt = api.now();
            const reason = match(settled).with({ status: 'unanswered' }, ({ reason: why }) => why).otherwise(() => null);
            routine.lastRun = {
              occurrence: checkpoint.occurrence,
              scheduledAt: routine.lastRun?.scheduledAt ?? finishedAt,
              startedAt: routine.lastRun?.startedAt ?? finishedAt,
              finishedAt,
              submissionId: submission.id,
              status: match(settled.status).with('done', () => 'done' as const).otherwise(() => 'unanswered' as const),
              reason,
              isQuiet,
            };
            routineTaskScheduleNext(routine, checkpoint, finishedAt);

            if (settled.status === 'done') {
              routine.failures = 0;
              routine.noted = null;

              return null;
            }

            return reason && !ROUTINE_NOT_FAILURES.has(reason) ? routineTaskNoteOf(routine, reason) : null;
          })
          .otherwise(() => null);

        return { status: 'running', checkpoint: { phase: 'check' } };
      }, context);

      await routineTaskNote(api, deps, note, checkpoint.name, context);
    },
  },
  abort: (_task, api, context) => api.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), context),
});
