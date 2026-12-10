import { Tray } from 'electrobun/main';
import { dirname, join } from 'node:path';
import { z } from 'zod';

// The tray icon is the one place, on both systems, that always opens Miolo or quits it: on Windows closing the window
// only hides it, so the notification area is how a person finds Miolo again. electrobun.config.ts copies the images
// beside the window's code.
const WINDOW_TRAY_FOLDER = join(dirname(Bun.main), '..', 'tray');

const WINDOW_TRAY_SIZE = 18;

const windowTrayClick = z.object({ data: z.object({ action: z.string() }) });

interface WindowTrayActions {
  open: () => void;
  quit: () => void;
}

export function windowTrayStart({ open, quit }: WindowTrayActions): void {
  const isMac = process.platform === 'darwin';

  const tray = new Tray({
    title: '',
    image: join(WINDOW_TRAY_FOLDER, isMac ? 'trayTemplate.png' : 'miolo.ico'),
    template: isMac,
    width: WINDOW_TRAY_SIZE,
    height: WINDOW_TRAY_SIZE,
  });

  tray.setMenu([
    { type: 'normal', label: 'Open Miolo', action: 'open' },
    { type: 'divider' },
    { type: 'normal', label: 'Quit Miolo', action: 'quit' },
  ]);

  // A click on the icon itself, with no menu item, comes with an empty action; it opens Miolo.
  tray.on('tray-clicked', (event: unknown) => {
    const action = windowTrayClick.safeParse(event).data?.data.action ?? '';

    if (action === 'quit') {
      quit();

      return;
    }

    open();
  });
}
