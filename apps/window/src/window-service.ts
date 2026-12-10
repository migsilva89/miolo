import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { lockUrl, makeLockService, pathDataDir, pathProgramsLoad } from '@miolo/core/window';
import { windowFileMerge } from './window-frame';

const WINDOW_SERVICE_WAIT_MS = 120_000;

const WINDOW_SERVICE_POLL_MS = 250;

const WINDOW_SERVICE_STOP_MS = 15_000;

// Set once the window has stopped the service, so the quit that follows goes ahead without stopping it again.
export const windowServiceState = { isStopped: false };

// A release carries the service inside the app, beside the window's own code (scripts/release-build.ts); a
// development build starts the checkout's, whose path the build baked in as MIOLO_SERVICE_ENTRY.
const WINDOW_SERVICE_SHIPPED = join(dirname(Bun.main), '..', 'service', 'main.js');

export async function windowServiceUrl(): Promise<string> {
  const locks = makeLockService({ dataDir: pathDataDir() });
  const running = await locks.queries.find();
  const started = { hasExited: false };

  if (!running) {
    const entry = existsSync(WINDOW_SERVICE_SHIPPED) ? WINDOW_SERVICE_SHIPPED : process.env.MIOLO_SERVICE_ENTRY;

    if (!entry) {
      throw new Error('The app carries no service and MIOLO_SERVICE_ENTRY is not set, so the service cannot be started');
    }

    await pathProgramsLoad();

    const service = spawn(process.execPath, [entry], {
      env: process.env,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });

    service.once('exit', () => {
      started.hasExited = true;
    });
    service.unref();
  }

  const deadline = Date.now() + WINDOW_SERVICE_WAIT_MS;

  const windowServiceWait = async (): Promise<string> => {
    const lock = await locks.queries.find();

    if (lock) {
      return `${lockUrl(lock.port)}/open?token=${encodeURIComponent(lock.token)}`;
    }

    if (started.hasExited && !locks.queries.isStarting()) {
      throw new Error('The Miolo service stopped while it was starting');
    }

    if (Date.now() >= deadline) {
      throw new Error('The Miolo service did not start');
    }

    await Bun.sleep(WINDOW_SERVICE_POLL_MS);

    return windowServiceWait();
  };

  return running ? `${lockUrl(running.port)}/open?token=${encodeURIComponent(running.token)}` : windowServiceWait();
}

export async function windowDataWrite(webData: string[]): Promise<void> {
  await windowFileMerge({ webData });
}

export async function windowServiceRestarted(): Promise<string> {
  const locks = makeLockService({ dataDir: pathDataDir() });
  const old = await locks.queries.find();
  const deadline = Date.now() + WINDOW_SERVICE_WAIT_MS;

  const windowServiceNext = async (): Promise<string> => {
    const lock = await locks.queries.find();

    if (lock && lock.pid !== old?.pid) {
      return `${lockUrl(lock.port)}/open?token=${encodeURIComponent(lock.token)}`;
    }

    if (Date.now() >= deadline) {
      return windowServiceUrl();
    }

    await Bun.sleep(WINDOW_SERVICE_POLL_MS);

    return windowServiceNext();
  };

  return windowServiceNext();
}

async function windowServiceGone(locks: ReturnType<typeof makeLockService>, deadline: number): Promise<void> {
  if (!await locks.queries.find() || Date.now() >= deadline) {
    return;
  }

  await Bun.sleep(WINDOW_SERVICE_POLL_MS);

  return windowServiceGone(locks, deadline);
}

// The service outlives the window on purpose, so quitting Miolo or restarting into an update stops it here and waits
// until it is gone (or 15 seconds pass).
export async function windowServiceStop(): Promise<void> {
  const locks = makeLockService({ dataDir: pathDataDir() });
  const running = await locks.queries.find();

  if (running) {
    process.kill(running.pid, 'SIGTERM');
    await windowServiceGone(locks, Date.now() + WINDOW_SERVICE_STOP_MS);
  }
}
