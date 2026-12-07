import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { Database } from 'bun:sqlite';

export interface RecallIndex {
  db: Database | null;
}

export interface RecallRow {
  entryId: number;
  conversationId: number;
  at: number;
  role: string;
  text: string;
}

export interface RecallHit extends RecallRow {
  before: Pick<RecallRow, 'role' | 'text'> | null;
  after: Pick<RecallRow, 'role' | 'text'> | null;
}

export type RecallScan = (query: PiDurableTypes.EntryQuery, limit: number) => Promise<PiDurableTypes.Page<PiDurableTypes.EntryRecord, PiDurableTypes.Cursor>>;
