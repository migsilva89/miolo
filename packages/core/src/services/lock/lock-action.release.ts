import { readFileSync, rmSync } from 'node:fs';
import { lockStartingPath } from './lock.utils';
import type * as LockTypes from '../../types/lock.types';

export function lockActionRelease({ dataDir }: LockTypes.LockServiceDeps, { pid }: Pick<LockTypes.LockFile, 'pid'>): void {
  const path = lockStartingPath(dataDir);
  const holder = Number(readFileSync(path, { encoding: 'utf8', flag: 'a+' }));

  if (holder === pid) {
    rmSync(path, { force: true });
  }
}
