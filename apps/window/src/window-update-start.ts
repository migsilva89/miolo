import { dlopen, FFIType, ptr } from 'bun:ffi';
import { tmpdir } from 'node:os';

const WINDOW_UPDATE_START_FLAGS = 0x08000000 | 0x00000200;

const WINDOW_UPDATE_START_INFO_SIZE = 104;

function windowUpdateStartWide(text: string) {
  return Buffer.from(`${text}\0`, 'utf16le');
}

// Bun.spawn lets the child inherit this process's handles, the one on its working folder (app\bin) among them, so the
// update helper held the very folder it had to rename and every swap ended in AccessDenied. CreateProcess with
// inheritance off, working in the temp folder, starts it holding nothing of the app.
export function windowUpdateStart(program: string, args: string[]): void {
  const kernel = dlopen('kernel32.dll', {
    CreateProcessW: {
      args: [FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.i32, FFIType.u32, FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr],
      returns: FFIType.i32,
    },
    CloseHandle: { args: [FFIType.u64], returns: FFIType.i32 },
  });

  const startup = new Uint8Array(WINDOW_UPDATE_START_INFO_SIZE);
  const started = new BigUint64Array(3);
  const line = [program, ...args].map((part) => `"${part}"`).join(' ');

  new DataView(startup.buffer).setUint32(0, WINDOW_UPDATE_START_INFO_SIZE, true);

  const command = windowUpdateStartWide(line);
  const folder = windowUpdateStartWide(tmpdir());
  const isStarted = kernel.symbols.CreateProcessW(null, ptr(command), null, null, 0, WINDOW_UPDATE_START_FLAGS, null, ptr(folder), ptr(startup), ptr(started));

  kernel.symbols.CloseHandle(started[0]);
  kernel.symbols.CloseHandle(started[1]);
  kernel.close();

  if (!isStarted) {
    throw new Error('Could not start the Electrobun update helper');
  }
}
