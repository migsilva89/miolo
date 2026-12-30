import { UPDATE_EVENT, updateReady } from '@miolo/contracts';
import { app } from 'electron';
import { autoUpdater } from 'electron-updater';
import { windowQuitState } from './window-app';
import { windowPageTell } from './window-page';
import { windowServiceStop } from './window-service';
import { windowNotesFetch } from './window-update-notes';
import type { UpdateNote } from '@miolo/contracts';
import type { WebContents } from 'electron';

const WINDOW_UPDATE_EVERY_MS = 6 * 60 * 60_000;

const windowUpdateState: { version: string | null; notes: UpdateNote[]; notesFor: string | null; isApplying: boolean } = {
  version: null,
  notes: [],
  notesFor: null,
  isApplying: false,
};

function windowUpdateTell(page: WebContents): void {
  if (!windowUpdateState.version) {
    return;
  }

  windowPageTell(page, UPDATE_EVENT, updateReady.parse({ version: windowUpdateState.version, notes: windowUpdateState.notes }));
}

// Asks the feed for the latest release and downloads it if it is not already here, whatever version is running.
async function windowUpdateFetch(): Promise<void> {
  const found = await autoUpdater.checkForUpdates();

  if (!found?.isUpdateAvailable) {
    return;
  }

  await found.downloadPromise;
  windowUpdateState.version = found.updateInfo.version;
}

// What the waiting update brings, read once per downloaded version for the pill's "What's new".
async function windowUpdateNotes(): Promise<void> {
  const ready = windowUpdateState.version;

  if (!ready || windowUpdateState.notesFor === ready) {
    return;
  }

  windowUpdateState.notes = await windowNotesFetch(app.getVersion(), ready);
  windowUpdateState.notesFor = ready;
}

async function windowUpdateCheck(page: WebContents): Promise<void> {
  await windowUpdateFetch();
  await windowUpdateNotes();
  windowUpdateTell(page);
}

// A release looks for a newer one at start and every 6 hours, and downloads it quietly; nothing restarts until the owner
// presses Restart on the home bar. A build from a checkout never replaces itself with a release.
export function windowUpdateWatch(page: WebContents): void {
  if (!app.isPackaged) {
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;
  // Fetching only what changed compares with the installed version's file, and every release here has the same file name:
  // it would always compare the new one with itself, fail, and download everything after all.
  autoUpdater.disableDifferentialDownload = true;

  const windowUpdateRun = () => void windowUpdateCheck(page).catch((error: unknown) => console.error('Update check failed:', error));

  windowUpdateRun();
  setInterval(windowUpdateRun, WINDOW_UPDATE_EVERY_MS);
}

export function windowUpdateAsked(page: WebContents): void {
  windowUpdateTell(page);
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

    await windowServiceStop();
    windowQuitState.isStarted = true;
    windowQuitState.isReady = true;
    autoUpdater.quitAndInstall(true, true);
  } finally {
    // On success the window has already quit; on a failure the owner may press Restart again.
    windowUpdateState.isApplying = false;
  }
}
