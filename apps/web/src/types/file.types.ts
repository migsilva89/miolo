export type FileHead =
  | { state: 'ready'; type: string; size: number }
  | { state: 'failed'; failure: string };
