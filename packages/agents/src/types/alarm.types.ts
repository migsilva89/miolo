export interface AlarmTarget { key: string; }
export interface AlarmSetParams extends AlarmTarget { at: number; }
export type AlarmHandler = (params: AlarmTarget) => void;

export interface AlarmServiceDeps {
  timers: Map<string, ReturnType<typeof setTimeout>>;
  handlers: Set<AlarmHandler>;
}
