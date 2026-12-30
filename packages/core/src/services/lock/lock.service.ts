import { lockActionClaim } from './lock-action.claim';
import { lockActionClear } from './lock-action.clear';
import { lockActionRelease } from './lock-action.release';
import { lockActionWrite } from './lock-action.write';
import { lockQueryFind } from './lock-query.find';
import { lockQueryLastPort } from './lock-query.last-port';
import { lockQueryStarting } from './lock-query.starting';
import type * as LockTypes from '../../types/lock.types';

export function makeLockService(deps: LockTypes.LockServiceDeps) {
  return {
    actions: {
      write: (lock: LockTypes.LockFile) => lockActionWrite(deps, lock),
      clear: (lock: Pick<LockTypes.LockFile, 'pid'>) => lockActionClear(deps, lock),
      claim: (lock: Pick<LockTypes.LockFile, 'pid'>) => lockActionClaim(deps, lock),
      release: (lock: Pick<LockTypes.LockFile, 'pid'>) => lockActionRelease(deps, lock),
    },
    queries: {
      find: async () => lockQueryFind(deps),
      lastPort: () => lockQueryLastPort(deps),
      isStarting: () => lockQueryStarting(deps),
    },
  };
}
