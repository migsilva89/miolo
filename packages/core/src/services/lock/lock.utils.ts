import { join } from 'node:path';
import { lockErrorCode } from '../../types/lock.types';

export function lockPath(dataDir: string): string {
  return join(dataDir, 'service.json');
}

export function lockStartingPath(dataDir: string): string {
  return join(dataDir, 'service.starting');
}

export function lockPortPath(dataDir: string): string {
  return join(dataDir, 'service.port');
}

export function lockUrl(port: number): string {
  return `http://127.0.0.1:${port}`;
}

export function lockIsAlive(pid: number): boolean {
  if (!Number.isSafeInteger(pid) || pid <= 0) {
    return false;
  }

  try {
    process.kill(pid, 0);

    return true;
  } catch (error) {
    return lockErrorCode.safeParse(error).data?.code === 'EPERM';
  }
}
