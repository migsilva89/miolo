import { CFunction, dlopen, FFIType, ptr, read } from 'bun:ffi';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Pointer } from 'bun:ffi';
import type { BrowserWindow } from 'electrobun/main';

// Windows: the window belongs to bin\bun.exe, so pinning the open Miolo to the taskbar pinned bun.exe, which starts
// nothing. Electrobun 2.0.2 sets no AppUserModelID or relaunch command, so the window gets them here through its
// property store: the same id as the app, launcher.exe as the command to pin, and "Miolo" as the pinned name.
// Nothing else changes: the service keeps running after the window closes, as before.
const WINDOW_TASKBAR_APP_ID = 'app.miolo.window';

const WINDOW_TASKBAR_TRIES = 20;

const WINDOW_TASKBAR_TRY_MS = 250;

const WINDOW_TASKBAR_VT_LPWSTR = 31;

const WINDOW_TASKBAR_SET_VALUE = 6;

const WINDOW_TASKBAR_COMMIT = 7;

const WINDOW_TASKBAR_RELEASE = 2;

// {886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99}
const WINDOW_TASKBAR_IID_PROPERTY_STORE = [0x886d8eeb, 0x8cf2, 0x4446, [0x8d, 0x02, 0xcd, 0xba, 0x1d, 0xbd, 0xcf, 0x99]] as const;

// PKEY_AppUserModel_*: {9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3} with these property ids.
const WINDOW_TASKBAR_FMTID = [0x9f4c2855, 0x9f79, 0x4b39, [0xa8, 0xd0, 0xe1, 0xd4, 0x2d, 0xe1, 0xd5, 0xf3]] as const;

const WINDOW_TASKBAR_KEYS = { relaunchCommand: 2, relaunchName: 4, id: 5 } as const;

type WindowTaskbarGuid = readonly [number, number, number, readonly number[]];

function windowTaskbarGuid([first, second, third, rest]: WindowTaskbarGuid, extra = 0): Uint8Array {
  const bytes = new Uint8Array(16 + extra);
  const view = new DataView(bytes.buffer);

  view.setUint32(0, first, true);
  view.setUint16(4, second, true);
  view.setUint16(6, third, true);
  bytes.set(rest, 8);

  return bytes;
}

function windowTaskbarKey(id: number): Uint8Array {
  const key = windowTaskbarGuid(WINDOW_TASKBAR_FMTID, 4);

  new DataView(key.buffer).setUint32(16, id, true);

  return key;
}

function windowTaskbarText(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(`${text}\0`, 'utf16le'));
}

function windowTaskbarLoad() {
  const user32 = dlopen('user32.dll', {
    FindWindowExW: { args: [FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr], returns: FFIType.ptr },
    GetWindowThreadProcessId: { args: [FFIType.ptr, FFIType.ptr], returns: FFIType.u32 },
    IsWindowVisible: { args: [FFIType.ptr], returns: FFIType.i32 },
  }).symbols;

  const shell32 = dlopen('shell32.dll', {
    SHGetPropertyStoreForWindow: { args: [FFIType.ptr, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
  }).symbols;

  return { user32, shell32 };
}

type WindowTaskbarNative = ReturnType<typeof windowTaskbarLoad>;

function windowTaskbarWindows({ user32 }: WindowTaskbarNative): Pointer[] {
  const found: Pointer[] = [];
  const owner = new Uint32Array(1);

  for (let next = user32.FindWindowExW(null, null, null, null); next; next = user32.FindWindowExW(null, next, null, null)) {
    user32.GetWindowThreadProcessId(next, ptr(owner));

    if (owner[0] === process.pid && user32.IsWindowVisible(next) !== 0) {
      // SAFETY: FindWindowExW returns a window handle; the loop stops at null.
      found.push(next as Pointer);
    }
  }

  return found;
}

// SAFETY: a COM object starts with its method table; the address read at the method's slot is that method.
function windowTaskbarAt(address: Pointer, offset: number): Pointer {
  return read.ptr(address, offset) as Pointer;
}

function windowTaskbarMethod(store: Pointer, index: number, args: FFIType[]) {
  return CFunction({
    ptr: windowTaskbarAt(windowTaskbarAt(store, 0), index * 8),
    args: [FFIType.ptr, ...args],
    returns: FFIType.i32,
  });
}

function windowTaskbarSet(store: Pointer, id: number, text: string): boolean {
  const value = windowTaskbarText(text);
  const variant = new Uint8Array(16);
  const view = new DataView(variant.buffer);

  view.setUint16(0, WINDOW_TASKBAR_VT_LPWSTR, true);
  view.setBigUint64(8, BigInt(ptr(value)), true);

  return windowTaskbarMethod(store, WINDOW_TASKBAR_SET_VALUE, [FFIType.ptr, FFIType.ptr])(store, ptr(windowTaskbarKey(id)), ptr(variant)) === 0;
}

function windowTaskbarLabel(native: WindowTaskbarNative, window: Pointer, launcher: string): boolean {
  const out = new BigUint64Array(1);

  if (native.shell32.SHGetPropertyStoreForWindow(window, ptr(windowTaskbarGuid(WINDOW_TASKBAR_IID_PROPERTY_STORE)), ptr(out)) !== 0 || out[0] === 0n) {
    return false;
  }

  // SAFETY: SHGetPropertyStoreForWindow wrote the store's address here and returned S_OK.
  const store = Number(out[0]) as Pointer;

  try {
    return windowTaskbarSet(store, WINDOW_TASKBAR_KEYS.relaunchCommand, `"${launcher}"`)
      && windowTaskbarSet(store, WINDOW_TASKBAR_KEYS.relaunchName, 'Miolo')
      && windowTaskbarSet(store, WINDOW_TASKBAR_KEYS.id, WINDOW_TASKBAR_APP_ID)
      && windowTaskbarMethod(store, WINDOW_TASKBAR_COMMIT, [])(store) === 0;
  } finally {
    windowTaskbarMethod(store, WINDOW_TASKBAR_RELEASE, [])(store);
  }
}

async function windowTaskbarTry(native: WindowTaskbarNative, launcher: string, attempt: number): Promise<void> {
  const windows = windowTaskbarWindows(native);

  if (windows.length > 0) {
    const labelled = windows.filter((window) => windowTaskbarLabel(native, window, launcher));

    console.log(`[window] Taskbar relaunch set on ${labelled.length} of ${windows.length} windows (${launcher})`);

    return;
  }

  if (attempt >= WINDOW_TASKBAR_TRIES) {
    console.log('[window] No window found to set the taskbar relaunch on');

    return;
  }

  await Bun.sleep(WINDOW_TASKBAR_TRY_MS);
  await windowTaskbarTry(native, launcher, attempt + 1);
}

// Windows: Electrobun 2.0.2 gives every window WS_EX_APPWINDOW, so the dock had its own taskbar button, with
// Electrobun's icon, since it is still hidden when the windows get Miolo's id (2026-12-03: an atom beside Miolo's brain).
// A tool window has no taskbar button and no Alt+Tab entry, like the dock on macOS. It is set before the first show,
// since the taskbar reads the style when the window appears.
const WINDOW_TASKBAR_EX_STYLE = -20;

const WINDOW_TASKBAR_APP_WINDOW = 0x40000n;

const WINDOW_TASKBAR_TOOL_WINDOW = 0x80n;

export function windowTaskbarHide(window: BrowserWindow) {
  const handle = window.ptr;

  if (process.platform !== 'win32' || !handle) {
    return;
  }

  const { GetWindowLongPtrW, SetWindowLongPtrW } = dlopen('user32.dll', {
    GetWindowLongPtrW: { args: [FFIType.ptr, FFIType.i32], returns: FFIType.i64 },
    SetWindowLongPtrW: { args: [FFIType.ptr, FFIType.i32, FFIType.i64], returns: FFIType.i64 },
  }).symbols;

  const style = BigInt(GetWindowLongPtrW(handle, WINDOW_TASKBAR_EX_STYLE));

  SetWindowLongPtrW(handle, WINDOW_TASKBAR_EX_STYLE, (style & ~WINDOW_TASKBAR_APP_WINDOW) | WINDOW_TASKBAR_TOOL_WINDOW);
}

// Tries for a few seconds, since the native window appears a moment after BrowserWindow returns.
export async function windowTaskbarPin(): Promise<void> {
  const launcher = join(dirname(process.execPath), 'launcher.exe');

  if (process.platform !== 'win32' || !existsSync(launcher)) {
    return;
  }

  await windowTaskbarTry(windowTaskbarLoad(), launcher, 1);
}
