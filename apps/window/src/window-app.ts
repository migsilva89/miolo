import { app } from 'electron';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { WINDOW_APP_ID } from './window.constants';

// Set once Miolo is really going, so every window lets itself be closed and the quit goes straight through.
export const windowQuitState = { isStarted: false, isReady: false };

// Where the browser keeps logins and passwords. Electron's own choice, a folder named Miolo, is the service's data
// folder on both systems. A test data folder gets a browser folder of its own, so it runs beside the real Miolo and
// shares nothing with it; so does a build from a checkout.
function windowAppFolder(): string {
  const dataDir = process.env.MIOLO_DATA_DIR;
  const suffix = dataDir ? `-${createHash('sha256').update(dataDir).digest('hex').slice(0, 8)}` : '';

  return join(app.getPath('appData'), WINDOW_APP_ID, `${app.isPackaged ? 'electron' : 'electron-dev'}${suffix}`);
}

export function windowAppPrepare(): void {
  // Another program could start Miolo with a debugging port, read its pages through it and use the saved passwords.
  if (app.isPackaged) {
    app.commandLine.removeSwitch('remote-debugging-port');
    app.commandLine.removeSwitch('remote-debugging-pipe');
  }

  app.setName(app.isPackaged ? 'Miolo' : 'Miolo-dev');
  app.setPath('userData', windowAppFolder());
  app.setPath('sessionData', windowAppFolder());

  // The taskbar groups and pins the window under this id; the installer gives its shortcuts the same one.
  app.setAppUserModelId(WINDOW_APP_ID);

  // A page a bot uses out of sight must keep drawing, or its clicks and pictures fail (window-browser.ts).
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

  // On a laptop with two GPUs, Windows gives an app the integrated one, which also draws the desktop. The home brain
  // filled it and stalled every other app while the fast one stood idle.
  if (process.platform === 'win32') {
    app.commandLine.appendSwitch('force_high_performance_gpu');
  }
}
