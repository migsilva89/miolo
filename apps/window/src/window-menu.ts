import { app, Menu } from 'electron';

// macOS: the menu bar, which is also what makes Cmd+C, Cmd+V and Cmd+Q work. Windows draws no menu; its pages have the
// same keys from the system.
export function windowMenuSet(): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);

    return;
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'Miolo',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit', label: 'Quit Miolo' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'selectAll' },
      ],
    },
    // For working on Miolo itself.
    ...app.isPackaged ? [] : [{ label: 'View', submenu: [{ role: 'reload' as const }, { role: 'toggleDevTools' as const }] }],
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
  ]));
}
