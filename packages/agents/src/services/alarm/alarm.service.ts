import { alarmActionClear } from './alarm-action.clear';
import { alarmActionSet } from './alarm-action.set';
import type * as AlarmTypes from '../../types/alarm.types';

export function makeAlarmService() {
  const deps: AlarmTypes.AlarmServiceDeps = { timers: new Map(), handlers: new Set() };

  return {
    set: (params: AlarmTypes.AlarmSetParams) => alarmActionSet(deps, params),
    clear: (params: AlarmTypes.AlarmTarget) => alarmActionClear(deps, params),
    listen: (handler: AlarmTypes.AlarmHandler) => {
      deps.handlers.add(handler);

      return () => deps.handlers.delete(handler);
    },
    close: () => {
      for (const key of deps.timers.keys()) {
        alarmActionClear(deps, { key });
      }

      deps.handlers.clear();
    },
  };
}

export type AlarmService = ReturnType<typeof makeAlarmService>;
