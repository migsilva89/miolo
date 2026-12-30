import { Menu, nativeImage, Tray } from 'electron';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface WindowTrayActions {
  open: () => void;
  quit: () => void;
}

// Electron removes an icon whose Tray is no longer held.
const windowTray: { current: Tray | null } = { current: null };

function windowTrayImage() {
  const folder = join(import.meta.dirname, 'tray');

  if (process.platform !== 'darwin') {
    return nativeImage.createFromPath(join(folder, 'miolo.ico'));
  }

  // One colour, drawn for a Retina screen; macOS paints it for a light or a dark menu bar.
  const image = nativeImage.createFromBuffer(readFileSync(join(folder, 'trayTemplate.png')), { scaleFactor: 2 });

  image.setTemplateImage(true);

  return image;
}

// The tray icon is the one place, on both systems, that always opens Miolo or quits it: on Windows closing the window
// only hides it, so the notification area is how a person finds Miolo again.
export function windowTrayStart({ open, quit }: WindowTrayActions): void {
  const tray = new Tray(windowTrayImage());

  tray.setToolTip('Miolo');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Miolo', click: open },
    { type: 'separator' },
    { label: 'Quit Miolo', click: quit },
  ]));

  // On macOS a click opens the menu above; on Windows it opens Miolo, and the menu is on the right button.
  if (process.platform !== 'darwin') {
    tray.on('click', open);
  }

  windowTray.current = tray;
}
