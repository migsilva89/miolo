import type * as AlarmTypes from '../../types/alarm.types';

export function alarmActionClear({ timers }: AlarmTypes.AlarmServiceDeps, { key }: AlarmTypes.AlarmTarget) {
  clearTimeout(timers.get(key));
  timers.delete(key);
}
