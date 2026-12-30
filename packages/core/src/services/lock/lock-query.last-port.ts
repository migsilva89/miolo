import { existsSync, readFileSync } from 'node:fs';
import { LOCK_PORT_HIGHEST } from './lock.constants';
import { lockPortPath } from './lock.utils';
import type * as LockTypes from '../../types/lock.types';

export function lockQueryLastPort({ dataDir }: LockTypes.LockServiceDeps): number {
  const path = lockPortPath(dataDir);
  const port = existsSync(path) ? Number(readFileSync(path, 'utf8')) : 0;

  return Number.isSafeInteger(port) && port > 0 && port <= LOCK_PORT_HIGHEST ? port : 0;
}
