// Stops every process started from this checkout: dev services, module workers, the dev window and mock servers
// (.local/mocks/). A process counts when its program is Bun or lives inside the checkout (outside node_modules, so a
// lint run is spared), and its command line or working folder is inside the checkout. Shells, editors and agents
// working here are left alone, and so are other checkouts and the installed Miolo.app.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { basename, isAbsolute, resolve, sep } from 'node:path';
import { z } from 'zod';

interface DevProcess { pid: number; ppid: number; program: string; command: string; cwd: string | null }

const ROOT = resolve(import.meta.dir, '..');

const DEV_STOP_WINDOWS = process.platform === 'win32';

// A checkout can be reached through a link (/tmp is /private/tmp on macOS); lsof reports the real path.
const DEV_STOP_ROOTS = [...new Set([ROOT, devStopReal(ROOT)])].map((root) => DEV_STOP_WINDOWS ? root.toLowerCase() : root);

const DEV_STOP_WAIT_MS = 12_000;

const DEV_STOP_POLL_MS = 200;

const DEV_STOP_PROGRAMS = new Set(['bun', 'bun.exe']);

// The window of a checkout runs on the Electron its packages brought.
const DEV_STOP_ELECTRON = '/node_modules/electron/dist/';

const devStopWindows = z.array(z.object({
  ProcessId: z.number(),
  ParentProcessId: z.number(),
  ExecutablePath: z.string().nullable(),
  CommandLine: z.string().nullable(),
}));

function devStopRun(command: string, args: string[]): string {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

  return result.error ? '' : result.stdout;
}

// ps prints the pid, then the asked column to the end of the line.
function devStopColumn(column: string): Map<number, string> {
  return new Map(devStopRun('ps', ['-axo', `pid=,${column}=`]).split('\n').flatMap((line) => {
    const found = /^\s*(\d+)\s+(.*)$/u.exec(line);

    return found ? [[Number(found[1]), found[2]] as const] : [];
  }));
}

// lsof prints one "p<pid>" line, then "n<folder>" for its working folder.
function devStopFolders(): Map<number, string> {
  const folders = new Map<number, string>();
  let pid = 0;

  for (const line of devStopRun('lsof', ['-nP', '-d', 'cwd', '-Fpn']).split('\n')) {
    if (line.startsWith('p')) {
      pid = Number(line.slice(1));
    } else if (line.startsWith('n') && pid) {
      folders.set(pid, line.slice(1));
    }
  }

  return folders;
}

function devStopUnix(): DevProcess[] {
  const parents = devStopColumn('ppid');
  const programs = devStopColumn('comm');
  const folders = devStopFolders();

  return [...devStopColumn('args').entries()].map(([pid, command]) => ({
    pid,
    ppid: Number(parents.get(pid) ?? 0),
    program: programs.get(pid) ?? '',
    command,
    cwd: folders.get(pid) ?? null,
  }));
}

// Windows keeps no working folder a script can read, so only the command line and the program count there.
function devStopWindowsList(): DevProcess[] {
  const listed = devStopRun('powershell', [
    '-NoProfile',
    '-Command',
    'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,ExecutablePath,CommandLine | ConvertTo-Json -Compress',
  ]);

  return devStopWindows.parse(JSON.parse(listed || '[]')).map((row) => ({
    pid: row.ProcessId,
    ppid: row.ParentProcessId,
    program: row.ExecutablePath ?? '',
    command: row.CommandLine ?? '',
    cwd: null,
  }));
}

function devStopReal(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

function devStopInside(path: string): boolean {
  const target = DEV_STOP_WINDOWS ? path.toLowerCase() : path;

  return DEV_STOP_ROOTS.some((root) => target === root || target.startsWith(root + sep));
}

function devStopMentions(command: string): boolean {
  const target = DEV_STOP_WINDOWS ? command.toLowerCase() : command;

  // The path must end where the checkout's name ends, so "miolo" does not match "miolo-2".
  return DEV_STOP_ROOTS.some((root) => target.split(root).slice(1).some((after) => /^(?:$|[\\/"'\s])/u.test(after)))
    || command.split(/\s+/u).some((word) => isAbsolute(word) && devStopInside(devStopReal(word)));
}

function devStopAncestors(all: DevProcess[]): Set<number> {
  const parents = new Map(all.map((entry) => [entry.pid, entry.ppid]));
  const kept = new Set<number>();
  let pid: number | undefined = process.pid;

  while (pid && !kept.has(pid)) {
    kept.add(pid);
    pid = parents.get(pid);
  }

  return kept;
}

async function devStopWait(pids: number[], deadline: number): Promise<number[]> {
  const alive = pids.filter((pid) => {
    try {
      process.kill(pid, 0);

      return true;
    } catch {
      return false;
    }
  });

  if (alive.length === 0 || Date.now() >= deadline) {
    return alive;
  }

  await Bun.sleep(DEV_STOP_POLL_MS);

  return devStopWait(alive, deadline);
}

const all = DEV_STOP_WINDOWS ? devStopWindowsList() : devStopUnix();
const kept = devStopAncestors(all);

function devStopIsOurs({ program, command, cwd }: DevProcess): boolean {
  const path = program.replaceAll('\\', '/');

  if (path.includes(DEV_STOP_ELECTRON)) {
    return devStopInside(devStopReal(program));
  }

  return !path.includes('.app/')
    && (DEV_STOP_PROGRAMS.has(basename(path)) || (devStopInside(program) && !program.includes('node_modules')))
    && (devStopMentions(command) || (cwd !== null && devStopInside(cwd)));
}

const found = all.filter((entry) => !kept.has(entry.pid) && devStopIsOurs(entry));

for (const entry of found) {
  try {
    process.kill(entry.pid, 'SIGTERM');
    console.log(`Stopped ${entry.pid}: ${entry.command.slice(0, 160)}`);
  } catch {
    // It ended on its own between the listing and now.
  }
}

const stubborn = await devStopWait(found.map((entry) => entry.pid), Date.now() + DEV_STOP_WAIT_MS);

for (const pid of stubborn) {
  process.kill(pid, 'SIGKILL');
  console.log(`Killed ${pid}: it did not stop in ${DEV_STOP_WAIT_MS / 1000} s`);
}

console.log(found.length === 0 ? `Nothing from ${ROOT} was running` : `Stopped ${found.length} process(es) from ${ROOT}`);
