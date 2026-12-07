import { dlopen, FFIType, ptr } from 'bun:ffi';
import { sep } from 'node:path';

const WINDOW_UPDATE_FREE_MAX = 4096;

const WINDOW_UPDATE_FREE_ACCESS = 0x1000 | 0x0001 | 0x00100000;

const WINDOW_UPDATE_FREE_WAIT_MS = 5000;

const WINDOW_UPDATE_FREE_PATH = 1024;

// Windows will not rename the app folder while any process still runs a file from it. Stopping the service leaves its
// module workers running, and a service from an earlier start can be left behind too, so the update failed with
// AccessDenied; it went through once nothing ran from the folder. So before the swap every process whose program lies
// in the app folder ends, except this window and its launcher, which the update helper waits for.
export function windowUpdateFree(appBundle: string, keep: number[]): void {
  const kernel = dlopen('kernel32.dll', {
    K32EnumProcesses: { args: [FFIType.ptr, FFIType.u32, FFIType.ptr], returns: FFIType.i32 },
    OpenProcess: { args: [FFIType.u32, FFIType.i32, FFIType.u32], returns: FFIType.ptr },
    QueryFullProcessImageNameW: { args: [FFIType.ptr, FFIType.u32, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
    TerminateProcess: { args: [FFIType.ptr, FFIType.u32], returns: FFIType.i32 },
    WaitForSingleObject: { args: [FFIType.ptr, FFIType.u32], returns: FFIType.u32 },
    CloseHandle: { args: [FFIType.ptr], returns: FFIType.i32 },
  });

  const pids = new Uint32Array(WINDOW_UPDATE_FREE_MAX);
  const used = new Uint32Array(1);
  const folder = `${appBundle.toLowerCase()}${sep}`;

  kernel.symbols.K32EnumProcesses(ptr(pids), pids.byteLength, ptr(used));

  for (const pid of pids.subarray(0, used[0] / Uint32Array.BYTES_PER_ELEMENT)) {
    const handle = pid === 0 || keep.includes(pid) ? null : kernel.symbols.OpenProcess(WINDOW_UPDATE_FREE_ACCESS, 0, pid);

    if (!handle) {
      continue;
    }

    const name = new Uint16Array(WINDOW_UPDATE_FREE_PATH);
    const size = new Uint32Array([WINDOW_UPDATE_FREE_PATH]);

    const program = kernel.symbols.QueryFullProcessImageNameW(handle, 0, ptr(name), ptr(size))
      ? Buffer.from(name.buffer, 0, size[0] * 2).toString('utf16le').toLowerCase()
      : '';

    if (program.startsWith(folder) && kernel.symbols.TerminateProcess(handle, 1)) {
      kernel.symbols.WaitForSingleObject(handle, WINDOW_UPDATE_FREE_WAIT_MS);
    }

    kernel.symbols.CloseHandle(handle);
  }

  kernel.close();
}
