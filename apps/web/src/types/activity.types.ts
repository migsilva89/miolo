export interface ActivityStep {
  id: string;
  title: string;
  status: 'running' | 'done' | 'failed';
}

export interface ActivityRun {
  id: string;
  trigger: string;
  request: string;
  at: number;
  steps: ActivityStep[];
  reply: string;
  isFailed: boolean;
}
