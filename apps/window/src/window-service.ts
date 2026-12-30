import { app } from 'electron';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as windowServicePause } from 'node:timers/promises';
import { lockUrl, makeLockService, pathDataDir, pathProgramsLoad } from '@miolo/core/window';
import { windowFileMerge } from './window-frame';

const WINDOW_SERVICE_WAIT_MS = 120_000;

const WINDOW_SERVICE_POLL_MS = 250;

const WINDOW_SERVICE_STOP_MS = 15_000;

// A release carries the service and the Bun program it runs on inside the app (scripts/release-stage.ts). Other agents
// and the start-at-login entry keep both paths, so they never move. A build from a checkout starts the checkout's
// service with the Bun that started the window (scripts/dev.ts).
const WINDOW_SERVICE_SHIPPED = join(process.resourcesPath, 'app', 'service', 'main.js');

const WINDOW_SERVICE_BUN = join(dirname(process.execPath), process.platform === 'win32' ? 'bun.exe' : 'bun');

async function windowServiceGone(locks: ReturnType<typeof makeLockService>, deadline: number): Promise<void> {
  if (!await locks.queries.find() || Date.now() >= deadline) {
    return;
  }

  await windowServicePause(WINDOW_SERVICE_POLL_MS);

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

export async function windowServiceUrl(): Promise<string> {
  const locks = makeLockService({ dataDir: pathDataDir() });
  const isShipped = existsSync(WINDOW_SERVICE_SHIPPED);
  const found = await locks.queries.find();
  // Another version's service may still run, when Miolo was installed over it by hand: its page and this window do not
  // understand each other, and its program is about to be cleaned up.
  const isOther = isShipped && found !== undefined && found.version !== app.getVersion();
  const running = isOther ? undefined : found;
  const started = { hasExited: false };

  if (isOther) {
    console.log(`[window] The service of ${found.version ?? 'an older Miolo'} stops; ${app.getVersion()} starts its own`);
    await windowServiceStop();
  }

  if (!running) {
    const [program, entry] = isShipped
      ? [WINDOW_SERVICE_BUN, WINDOW_SERVICE_SHIPPED]
      : [process.env.MIOLO_SERVICE_BUN, process.env.MIOLO_SERVICE_ENTRY];

    if (!program || !entry) {
      throw new Error('The app carries no service; start a checkout with bun run dev in apps/window');
    }

    await pathProgramsLoad();

    const service = spawn(program, [entry], {
      env: process.env,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });

    service.once('exit', () => {
      started.hasExited = true;
    });
    service.once('error', (error) => {
      console.error('[window] The service could not be started:', error);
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

    await windowServicePause(WINDOW_SERVICE_POLL_MS);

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

    await windowServicePause(WINDOW_SERVICE_POLL_MS);

    return windowServiceNext();
  };

  return windowServiceNext();
}
