import { mkdirSync, writeFileSync } from 'node:fs';
import { lockPath } from './lock.utils';
import type * as LockTypes from '../../types/lock.types';

export function lockActionWrite({ dataDir }: LockTypes.LockServiceDeps, lock: LockTypes.LockFile): void {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(lockPath(dataDir), `${JSON.stringify(lock)}\n`, { mode: 0o600 });
}
