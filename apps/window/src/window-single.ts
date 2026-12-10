import { dlopen, FFIType } from 'bun:ffi';
import { mkdirSync, watch } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathDataDir } from '@miolo/core/window';

const WINDOW_SINGLE_WAIT_TIMEOUT = 0x102;

// Written by a second launch, watched by the running window.
const WINDOW_SINGLE_SHOW_FILE = 'window-show';

// Windows: nothing stopped a second Miolo window. Opening Miolo from the Start menu while its window was hidden started
// another launcher with its own WebView2 processes, and a tester found three copies using 8.6 GB (2026-12-09). A named
// mutex, one per data folder so a test folder can run beside the real one, tells a second launch that a window is
// already running; it asks that window to show itself and quits. macOS needs none of this: a second open of the app
// reaches the running one as `reopen`.
export async function windowSingleOther(): Promise<boolean> {
  if (process.platform !== 'win32') {
    return false;
  }

  const dataDir = pathDataDir();

  const name = Buffer.from(`Local\\app.miolo.window.${Bun.hash(dataDir).toString(16)}\0`, 'utf16le');

  const kernel = dlopen('kernel32.dll', {
    CreateMutexW: { args: [FFIType.ptr, FFIType.i32, FFIType.ptr], returns: FFIType.ptr },
    WaitForSingleObject: { args: [FFIType.ptr, FFIType.u32], returns: FFIType.u32 },
    CloseHandle: { args: [FFIType.ptr], returns: FFIType.i32 },
  });

  // Creating the mutex and taking it without waiting is one step each launch, so two launches at the same moment
  // cannot both win; the window that took it holds it until it ends, and Windows releases it with the process.
  const mutex = kernel.symbols.CreateMutexW(null, 0, name);

  if (mutex && kernel.symbols.WaitForSingleObject(mutex, 0) === WINDOW_SINGLE_WAIT_TIMEOUT) {
    kernel.symbols.CloseHandle(mutex);
    await mkdir(dataDir, { recursive: true });
    await writeFile(join(dataDir, WINDOW_SINGLE_SHOW_FILE), String(Date.now()));

    return true;
  }

  return false;
}

// The running window shows itself when a second launch asks.
export function windowSingleWatch(show: () => void): void {
  if (process.platform !== 'win32') {
    return;
  }

  mkdirSync(pathDataDir(), { recursive: true });
  watch(pathDataDir(), (_event, file) => {
    if (file === WINDOW_SINGLE_SHOW_FILE) {
      show();
    }
  });
}
