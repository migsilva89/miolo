import { dlopen, FFIType, ptr } from 'bun:ffi';
import { dirname } from 'node:path';
import { SYSTEM_WINDOWS_SHOW_NORMAL } from './system.constants';

function systemWide(text: string) {
  return Buffer.from(`${text}\0`, 'utf16le');
}

function systemOpenWindows(target: string): void {
  const shell = dlopen('shell32.dll', {
    ShellExecuteW: { args: [FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.i32], returns: FFIType.ptr },
  });

  shell.symbols.ShellExecuteW(null, ptr(systemWide('open')), ptr(systemWide(target)), null, null, SYSTEM_WINDOWS_SHOW_NORMAL);
  shell.close();
}

export function systemOpenUrl(url: string): void {
  if (!/^https?:\/\//u.test(url)) {
    return;
  }

  if (process.platform === 'win32') {
    systemOpenWindows(url);

    return;
  }

  Bun.spawn([process.platform === 'darwin' ? 'open' : 'xdg-open', url], {
    stdout: 'ignore',
    stderr: 'ignore',
  });
}

export function systemShowFile(path: string): void {
  const show = new Map<NodeJS.Platform, string[]>([['darwin', ['open', '-R', path]], ['win32', ['explorer', `/select,${path}`]]]);

  Bun.spawn(show.get(process.platform) ?? ['xdg-open', dirname(path)], {
    stdout: 'ignore',
    stderr: 'ignore',
    windowsHide: true,
  });
}

export function systemOpenPath(path: string): void {
  if (process.platform === 'win32') {
    systemOpenWindows(path);

    return;
  }

  Bun.spawn([process.platform === 'darwin' ? 'open' : 'xdg-open', path], {
    stdout: 'ignore',
    stderr: 'ignore',
  });
}
