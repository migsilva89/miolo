import { Errors } from '@miolo/errors';
import { dlopen, FFIType, ptr } from 'bun:ffi';
import { TERMINAL_WINDOWS_POLL_MS, TERMINAL_WINDOWS_READ_MAX } from './terminal.constants';
import type * as TerminalTypes from '../../types/terminal.types';

const TERMINAL_WINDOWS_ATTRIBUTE_PSEUDOCONSOLE = 0x0002_0016;

const TERMINAL_WINDOWS_EXTENDED_STARTUP = 0x0008_0000;

const TERMINAL_WINDOWS_UNICODE_ENVIRONMENT = 0x0000_0400;

const TERMINAL_WINDOWS_STARTUP_SIZE = 112;

const TERMINAL_WINDOWS_ATTRIBUTE_OFFSET = 104;

const TERMINAL_WINDOWS_FLAGS_OFFSET = 60;

const TERMINAL_WINDOWS_USE_STD_HANDLES = 0x0000_0100;

function terminalWindowsKernel() {
  return dlopen('kernel32.dll', {
    CreatePipe: { args: [FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.u32], returns: FFIType.i32 },
    CreatePseudoConsole: { args: [FFIType.u32, FFIType.ptr, FFIType.ptr, FFIType.u32, FFIType.ptr], returns: FFIType.i32 },
    ResizePseudoConsole: { args: [FFIType.ptr, FFIType.u32], returns: FFIType.i32 },
    ClosePseudoConsole: { args: [FFIType.ptr], returns: FFIType.void },
    InitializeProcThreadAttributeList: { args: [FFIType.ptr, FFIType.u32, FFIType.u32, FFIType.ptr], returns: FFIType.i32 },
    UpdateProcThreadAttribute: { args: [FFIType.ptr, FFIType.u32, FFIType.u64, FFIType.ptr, FFIType.u64, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
    CreateProcessW: {
      args: [FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.i32, FFIType.u32, FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr],
      returns: FFIType.i32,
    },
    PeekNamedPipe: { args: [FFIType.ptr, FFIType.ptr, FFIType.u32, FFIType.ptr, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
    ReadFile: { args: [FFIType.ptr, FFIType.ptr, FFIType.u32, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
    WriteFile: { args: [FFIType.ptr, FFIType.ptr, FFIType.u32, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
    WaitForSingleObject: { args: [FFIType.ptr, FFIType.u32], returns: FFIType.u32 },
    GetExitCodeProcess: { args: [FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
    TerminateProcess: { args: [FFIType.ptr, FFIType.u32], returns: FFIType.i32 },
    CloseHandle: { args: [FFIType.ptr], returns: FFIType.i32 },
  }).symbols;
}

function terminalWindowsWide(text: string) {
  return Buffer.from(`${text}\0`, 'utf16le');
}

function terminalWindowsSize(cols: number, rows: number) {
  return ((rows & 0xFF_FF) << 16 | (cols & 0xFF_FF)) >>> 0;
}

function terminalWindowsShell() {
  const shell = Bun.which('pwsh') ?? Bun.which('powershell') ?? 'powershell.exe';

  return `"${shell}" -NoLogo`;
}

function terminalWindowsEnvironment(env: TerminalTypes.TerminalShellParams['env']) {
  const pairs = Object.entries(env).flatMap(([key, value]) => (value === undefined ? [] : [`${key}=${value}`]));

  return Buffer.from(`${pairs.join('\0')}\0\0`, 'utf16le');
}

export function terminalWindowsSpawn({ folder, cols, rows, env, onData }: TerminalTypes.TerminalShellParams): TerminalTypes.TerminalShell {
  const kernel = terminalWindowsKernel();
  const inRead = new BigUint64Array(1);
  const inWrite = new BigUint64Array(1);
  const outRead = new BigUint64Array(1);
  const outWrite = new BigUint64Array(1);
  const pseudo = new BigUint64Array(1);

  if (!kernel.CreatePipe(inRead, inWrite, null, 0) || !kernel.CreatePipe(outRead, outWrite, null, 0)) {
    throw new Errors.INTERNAL_ERROR({ internal: 'Windows refused to make the terminal\'s pipes' });
  }

  if (kernel.CreatePseudoConsole(terminalWindowsSize(cols, rows), inRead[0], outWrite[0], 0, pseudo) !== 0) {
    throw new Errors.INTERNAL_ERROR({ internal: 'Windows refused to make a pseudo console' });
  }

  const listSize = new BigUint64Array(1);

  kernel.InitializeProcThreadAttributeList(null, 1, 0, listSize);

  const attributes = Buffer.alloc(Number(listSize[0]));

  kernel.InitializeProcThreadAttributeList(attributes, 1, 0, listSize);
  kernel.UpdateProcThreadAttribute(attributes, 0, TERMINAL_WINDOWS_ATTRIBUTE_PSEUDOCONSOLE, pseudo[0], 8, null, null);

  const startup = Buffer.alloc(TERMINAL_WINDOWS_STARTUP_SIZE);
  const startupView = new DataView(startup.buffer, startup.byteOffset, startup.byteLength);

  startupView.setUint32(0, TERMINAL_WINDOWS_STARTUP_SIZE, true);
  startupView.setUint32(TERMINAL_WINDOWS_FLAGS_OFFSET, TERMINAL_WINDOWS_USE_STD_HANDLES, true);
  startupView.setBigUint64(TERMINAL_WINDOWS_ATTRIBUTE_OFFSET, BigInt(ptr(attributes)), true);

  const processInfo = Buffer.alloc(24);
  const flags = TERMINAL_WINDOWS_EXTENDED_STARTUP | TERMINAL_WINDOWS_UNICODE_ENVIRONMENT;
  const command = terminalWindowsWide(terminalWindowsShell());
  const isMade = kernel.CreateProcessW(null, command, null, null, 0, flags, terminalWindowsEnvironment(env), terminalWindowsWide(folder), startup, processInfo);

  kernel.CloseHandle(inRead[0]);
  kernel.CloseHandle(outWrite[0]);

  if (!isMade) {
    kernel.ClosePseudoConsole(pseudo[0]);
    throw new Errors.INTERNAL_ERROR({ internal: 'Windows could not start PowerShell in the terminal' });
  }

  const infoView = new DataView(processInfo.buffer, processInfo.byteOffset, processInfo.byteLength);
  const child = infoView.getBigUint64(0, true);
  const pid = infoView.getUint32(16, true);
  const available = new Uint32Array(1);
  const done = new Uint32Array(1);
  const exitCode = new Uint32Array(1);
  const chunk = Buffer.alloc(TERMINAL_WINDOWS_READ_MAX);
  let isOver = false;

  kernel.CloseHandle(infoView.getBigUint64(8, true));

  const { promise: exited, resolve } = Promise.withResolvers<number | null>();

  const terminalWindowsDrain = () => {
    while (kernel.PeekNamedPipe(outRead[0], null, 0, null, available, null) && available[0] > 0) {
      const wanted = Math.min(available[0], TERMINAL_WINDOWS_READ_MAX);

      if (!kernel.ReadFile(outRead[0], chunk, wanted, done, null) || done[0] === 0) {
        return;
      }

      onData(Uint8Array.from(chunk.subarray(0, done[0])));
    }
  };

  const poll = setInterval(() => {
    terminalWindowsDrain();

    if (isOver || kernel.WaitForSingleObject(child, 0) !== 0) {
      return;
    }

    isOver = true;
    terminalWindowsDrain();
    clearInterval(poll);
    kernel.GetExitCodeProcess(child, exitCode);
    kernel.ClosePseudoConsole(pseudo[0]);
    kernel.CloseHandle(outRead[0]);
    kernel.CloseHandle(inWrite[0]);
    kernel.CloseHandle(child);
    resolve(exitCode[0]);
  }, TERMINAL_WINDOWS_POLL_MS);

  return {
    pid,
    exited,
    write: (data) => {
      const bytes = Buffer.from(data, 'utf8');

      if (!isOver) {
        kernel.WriteFile(inWrite[0], bytes, bytes.length, done, null);
      }
    },
    resize: (nextCols, nextRows) => {
      if (!isOver) {
        kernel.ResizePseudoConsole(pseudo[0], terminalWindowsSize(nextCols, nextRows));
      }
    },
    kill: () => {
      if (!isOver) {
        kernel.TerminateProcess(child, 1);
      }
    },
    hasChildren: () => false,
  };
}
