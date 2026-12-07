import type { Routine, RoutineSchedule } from '@miolo/contracts';

const ROUTINE_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const ROUTINE_SIMPLE_CRON = /^(\d{1,2}) (\d{1,2}) \* \* (\*|[0-6](?:-[0-6])?(?:,[0-6](?:-[0-6])?)*)$/u;

function routineDays(written: string): string {
  const field = written === '*' ? written : written.split(',').flatMap((part) => {
    const [from = 0, to = from] = part.split('-').map(Number);

    return Array.from({ length: Math.max(0, to - from) + 1 }, (_, offset) => from + offset);
  }).join(',');

  if (field === '*' || field === '0,1,2,3,4,5,6') {
    return 'Every day';
  }

  if (field === '1,2,3,4,5') {
    return 'Weekdays';
  }

  return field === '0,6' ? 'Weekends' : field.split(',').map((day) => ROUTINE_DAY_NAMES[Number(day)] ?? day).join(', ');
}

export function routineScheduleText(schedule: RoutineSchedule): string {
  if (schedule.kind === 'interval') {
    if (schedule.minutes % 60 !== 0) {
      return `Every ${schedule.minutes} min`;
    }

    return schedule.minutes === 60 ? 'Every hour' : `Every ${schedule.minutes / 60} hours`;
  }

  if (schedule.kind === 'once') {
    return `Once, ${new Date(schedule.runAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`;
  }

  const simple = ROUTINE_SIMPLE_CRON.exec(schedule.expression.trim());

  if (!simple) {
    return `Cron ${schedule.expression}`;
  }

  const [, minute = '0', hour = '0', days = '*'] = simple;

  return `${routineDays(days)} at ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

function routineWhen(at: number, now: number): string {
  const minutes = Math.round(Math.abs(at - now) / 60_000);

  const routineSpan = () => {
    if (minutes < 1) {
      return 'a moment';
    }

    if (minutes < 60) {
      return `${minutes} min`;
    }

    return minutes < 1440 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} d`;
  };

  return at > now ? `in ${routineSpan()}` : `${routineSpan()} ago`;
}

export function routineStatusText(routine: Routine, now: number): string {
  const run = routine.lastRun;

  const routineLast = () => {
    if (!run) {
      return 'Not run yet';
    }

    if (run.status === 'running') {
      return 'Running now';
    }

    const done = run.isQuiet ? 'Ran, nothing to report' : 'Ran';
    const said = { done, unanswered: 'Unanswered', blocked: 'Blocked' }[run.status];

    return `${said} ${routineWhen(run.finishedAt ?? run.startedAt, now)}`;
  };

  if (routine.pausedReason) {
    return `Paused after ${routine.failures ?? 0} failures: ${routine.pausedReason}`;
  }

  if (!routine.isEnabled) {
    return `${routineLast()} · paused`;
  }

  return routine.nextRunAt === null ? routineLast() : `${routineLast()} · next ${routineWhen(routine.nextRunAt, now)}`;
}

export function routineLocalInput(at: number): string {
  const date = new Date(at);

  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
