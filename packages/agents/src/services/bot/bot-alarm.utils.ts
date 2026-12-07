import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { ROUTINE } from '../routine/routine.constants';
import { BOT_APPROVAL } from './bot.constants';
import type { AlarmService } from '../alarm/alarm.service';
import type { RoutineService } from '../routine/routine.service';
import type { ConversationId, Harness } from '@earendil-works/pi-durable';

const ALARM_DEBOUNCE_MS = 1_000;
const ALARM_HEARTBEAT_MS = 60_000;

async function botAlarmDeadline(harness: Harness, routines: RoutineService, conversationId: ConversationId) {
  const now = Date.now();
  const stored = await routines.queries.list({ conversationId }, BACKGROUND_CONTEXT);
  const graph = await harness.watchTaskGraph(BACKGROUND_CONTEXT);

  try {
    const tasks = Object.values(graph.value.tasks).filter((task) => !task.abortRequested);

    const approvals = await Promise.all(tasks.filter((task) => task.kind === 'pi.tool').map(async (task) => (
      await harness.snapshot(BOT_APPROVAL, task.id, BACKGROUND_CONTEXT)
    )?.approval));

    const deadlines = [
      ...stored.flatMap((routine) => routine.isEnabled && routine.nextRunAt !== null ? [routine.nextRunAt] : []),
      ...approvals.flatMap((approval) => approval?.status === 'pending' ? [approval.expiresAt] : []),
      ...(tasks.some((task) => task.kind !== ROUTINE.task) ? [now + ALARM_HEARTBEAT_MS] : []),
    ];

    return deadlines.length === 0 ? null : Math.max(now, Math.min(...deadlines));
  } finally {
    await graph.stop();
  }
}

export function botAlarm(
  alarm: AlarmService,
  key: string,
  harness: Harness,
  routines: RoutineService,
  conversationId: ConversationId,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancelled = false;

  const botAlarmArm = async () => {
    const at = await botAlarmDeadline(harness, routines, conversationId).catch(() => null);

    if (cancelled) {
      return;
    }

    if (at === null) {
      alarm.clear({ key });
    } else {
      alarm.set({ key, at });
    }
  };

  return {
    schedule: () => {
      clearTimeout(timer);
      timer = setTimeout(() => void botAlarmArm(), ALARM_DEBOUNCE_MS);
      timer.unref();
    },
    cancel: () => {
      cancelled = true;
      clearTimeout(timer);
      alarm.clear({ key });
    },
  };
}
