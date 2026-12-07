import { existsSync, readFileSync } from 'node:fs';
import { lockFile } from '../../types/lock.types';
import { LOCK_HEALTH_TIMEOUT_MS } from './lock.constants';
import { lockPath, lockUrl } from './lock.utils';
import type * as LockTypes from '../../types/lock.types';

export async function lockQueryFind({ dataDir }: LockTypes.LockServiceDeps): Promise<LockTypes.LockFile | undefined> {
  const path = lockPath(dataDir);
  const saved = existsSync(path) ? lockFile.safeParse(JSON.parse(readFileSync(path, 'utf8'))) : undefined;

  if (!saved?.success) {
    return undefined;
  }

  const answer = await fetch(`${lockUrl(saved.data.port)}/health`, {
    headers: { authorization: `Bearer ${saved.data.token}` },
    signal: AbortSignal.timeout(LOCK_HEALTH_TIMEOUT_MS),
  }).catch(() => undefined);

  return answer?.ok ? saved.data : undefined;
}
