import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { lockIsAlive, lockStartingPath } from './lock.utils';
import type * as LockTypes from '../../types/lock.types';

export function lockActionClaim({ dataDir }: LockTypes.LockServiceDeps, { pid }: Pick<LockTypes.LockFile, 'pid'>): boolean {
  const path = lockStartingPath(dataDir);

  mkdirSync(dataDir, { recursive: true });

  try {
    writeFileSync(path, String(pid), { flag: 'wx', mode: 0o600 });

    return true;
  } catch {
    const holder = Number(readFileSync(path, 'utf8'));

    if (lockIsAlive(holder) && holder !== pid) {
      return false;
    }

    rmSync(path, { force: true });

    return lockActionClaim({ dataDir }, { pid });
  }
}
