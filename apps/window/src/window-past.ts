import { app } from 'electron';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as windowPastWait } from 'node:timers/promises';
import { promisify } from 'node:util';
import { WINDOW_APP_ID } from './window.constants';

// The update's last programs may still be closing.
const WINDOW_PAST_WAIT_MS = 20_000;

const WINDOW_PAST_TRIES = 6;

const WINDOW_PAST_ENTRY = [String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall`, `${WINDOW_APP_ID}.stable`].join('\\');

const windowPastRun = promisify(execFile);

function windowPastFolder(): string | null {
  const root = process.platform === 'win32' ? process.env.LOCALAPPDATA : app.getPath('appData');

  return root ? join(root, WINDOW_APP_ID, 'stable') : null;
}

async function windowPastRemove(folder: string, tries: number): Promise<boolean> {
  await windowPastWait(WINDOW_PAST_WAIT_MS, null, { ref: false });

  try {
    await rm(folder, { recursive: true });

    return true;
  } catch (error) {
    if (tries > 1) {
      return windowPastRemove(folder, tries - 1);
    }

    console.error('[window] The folder of the older Miolo stays for now:', error);

    return false;
  }
}

// Until 0.1.71 the window ran on Electrobun and kept a folder of its own: on Windows the whole old app, on both systems
// its update files and its browser's logins, which this browser cannot read. Nothing uses it now, and logins should not
// lie around, so it goes once this version is open. A test data folder never touches it: that is the real Miolo's.
export async function windowPastClean(): Promise<void> {
  const folder = windowPastFolder();

  if (!app.isPackaged || process.env.MIOLO_DATA_DIR || !folder || !existsSync(folder)) {
    return;
  }

  // Its entry in Windows' list of apps would offer to uninstall something that is gone.
  if (await windowPastRemove(folder, WINDOW_PAST_TRIES) && process.platform === 'win32') {
    await windowPastRun('reg', ['delete', WINDOW_PAST_ENTRY, '/f'], { windowsHide: true });
  }
}
