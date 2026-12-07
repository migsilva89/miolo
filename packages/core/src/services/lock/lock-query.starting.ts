import { existsSync, readFileSync } from 'node:fs';
import { lockIsAlive, lockStartingPath } from './lock.utils';
import type * as LockTypes from '../../types/lock.types';

export function lockQueryStarting({ dataDir }: LockTypes.LockServiceDeps): boolean {
  const path = lockStartingPath(dataDir);

  return existsSync(path) && lockIsAlive(Number(readFileSync(path, 'utf8')));
}
