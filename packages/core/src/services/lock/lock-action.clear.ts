import { existsSync, readFileSync, rmSync } from 'node:fs';
import { lockFile } from '../../types/lock.types';
import { lockPath } from './lock.utils';
import type * as LockTypes from '../../types/lock.types';

export function lockActionClear({ dataDir }: LockTypes.LockServiceDeps, { pid }: Pick<LockTypes.LockFile, 'pid'>): void {
  const path = lockPath(dataDir);
  const saved = existsSync(path) ? lockFile.safeParse(JSON.parse(readFileSync(path, 'utf8'))) : undefined;

  if (saved?.success && saved.data.pid === pid) {
    rmSync(path, { force: true });
  }
}
