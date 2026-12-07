import { alarmActionClear } from './alarm-action.clear';
import { ALARM_MAX_DELAY_MS } from './alarm.constants';
import type * as AlarmTypes from '../../types/alarm.types';

export function alarmActionSet(deps: AlarmTypes.AlarmServiceDeps, { key, at }: AlarmTypes.AlarmSetParams) {
  alarmActionClear(deps, { key });

  const delay = Math.max(0, at - Date.now());

  const timer = setTimeout(() => {
    deps.timers.delete(key);

    if (delay > ALARM_MAX_DELAY_MS) {
      alarmActionSet(deps, { key, at });
      return;
    }

    for (const handler of deps.handlers) {
      handler({ key });
    }
  }, Math.min(delay, ALARM_MAX_DELAY_MS));

  timer.unref();
  deps.timers.set(key, timer);
}
