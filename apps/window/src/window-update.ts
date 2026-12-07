import { UPDATE_EVENT, updateReady } from '@miolo/contracts';
import { Updater } from 'electrobun/main';
import { makeLockService, pathDataDir } from '@miolo/core/window';
import { windowNotesFetch } from './window-update-notes';
import { windowUpdateApplyWindows } from './window-update-windows';
import type { UpdateNote } from '@miolo/contracts';

const WINDOW_UPDATE_EVERY_MS = 6 * 60 * 60_000;

const WINDOW_UPDATE_STOP_MS = 15_000;

const WINDOW_UPDATE_POLL_MS = 250;

interface WindowUpdateView {
  executeJavascript: (js: string) => void;
}

const windowUpdateState: { version: string | null; notes: UpdateNote[]; notesFor: string | null; isApplying: boolean } = {
  version: null,
  notes: [],
  notesFor: null,
  isApplying: false,
};

function windowUpdateTell(view: WindowUpdateView): void {
  if (!windowUpdateState.version) {
    return;
  }

  const detail = JSON.stringify(updateReady.parse({ version: windowUpdateState.version, notes: windowUpdateState.notes }));

  view.executeJavascript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(UPDATE_EVENT)}, { detail: ${detail} }))`);
}

// Asks the feed for the latest release and downloads it if it is not already here; Electrobun goes straight to the
// latest, whatever version is running.
async function windowUpdateFetch(): Promise<void> {
  const found = await Updater.checkForUpdate();

  if (!found.updateAvailable) {
    return;
  }

  if (!found.updateReady) {
    await Updater.downloadUpdate();
  }

  const ready = Updater.updateInfo();

  if (ready.updateReady) {
    windowUpdateState.version = ready.version;
  }
}

// What the waiting update brings, read once per downloaded version for the pill's "What's new".
async function windowUpdateNotes(): Promise<void> {
  const ready = windowUpdateState.version;

  if (!ready || windowUpdateState.notesFor === ready) {
    return;
  }

  windowUpdateState.notes = await windowNotesFetch(await Updater.localInfo.version(), ready);
  windowUpdateState.notesFor = ready;
}

async function windowUpdateCheck(view: WindowUpdateView): Promise<void> {
  await windowUpdateFetch();
  await windowUpdateNotes();
  windowUpdateTell(view);
}

// A release looks for a newer one at start and every 6 hours, and downloads it quietly; nothing restarts until the owner
// presses Restart on the home bar. Development builds have no update address, and Electrobun skips them.
export function windowUpdateWatch(view: WindowUpdateView): void {
  const windowUpdateRun = () => void windowUpdateCheck(view).catch((error: unknown) => console.error('Update check failed:', error));

  windowUpdateRun();
  setInterval(windowUpdateRun, WINDOW_UPDATE_EVERY_MS);
}

export function windowUpdateAsked(view: WindowUpdateView): void {
  windowUpdateTell(view);
}

async function windowUpdateServiceGone(locks: ReturnType<typeof makeLockService>, deadline: number): Promise<void> {
  if (!await locks.queries.find() || Date.now() >= deadline) {
    return;
  }

  await Bun.sleep(WINDOW_UPDATE_POLL_MS);

  return windowUpdateServiceGone(locks, deadline);
}

// The service outlives the window, so it stops first; the updated window starts the updated service.
export async function windowUpdateApply(): Promise<void> {
  // The look before restarting can take a while, and a second press must not start a second update.
  if (!windowUpdateState.version || windowUpdateState.isApplying) {
    return;
  }

  windowUpdateState.isApplying = true;

  try {
    // Releases come often, so the one downloaded hours ago may be old by now: look again so a restart lands on the latest,
    // and keep the one already here if the feed cannot be reached.
    await windowUpdateFetch().catch((error: unknown) => console.error('Update check before restart failed:', error));

    const startWindows = process.platform === 'win32' ? windowUpdateApplyWindows(windowUpdateState.version) : null;
    const locks = makeLockService({ dataDir: pathDataDir() });
    const running = await locks.queries.find();

    if (running) {
      process.kill(running.pid, 'SIGTERM');
      await windowUpdateServiceGone(locks, Date.now() + WINDOW_UPDATE_STOP_MS);
    }

    if (startWindows) {
      startWindows();

      return;
    }

    await Updater.applyUpdate();
  } finally {
    // On success the window has already quit; on a failure the owner may press Restart again.
    windowUpdateState.isApplying = false;
  }
}
