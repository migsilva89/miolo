import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

export function pathDataDir(): string {
  if (process.env.MIOLO_DATA_DIR) {
    return process.env.MIOLO_DATA_DIR;
  }

  if (process.platform === 'win32') {
    return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'Miolo');
  }

  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'Miolo');
  }

  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'miolo');
}

const PATH_SHELL_MARK = '__MIOLO_PATH__';

const PATH_SHELL_TIMEOUT_MS = 4000;

async function pathShellRead(): Promise<string[]> {
  const shell = process.env.SHELL ?? '/bin/zsh';

  try {
    const child = Bun.spawn([shell, '-ilc', `printf '${PATH_SHELL_MARK}%s${PATH_SHELL_MARK}' "$PATH"`], {
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'ignore',
      timeout: PATH_SHELL_TIMEOUT_MS,
    });

    const text = await new Response(child.stdout).text();

    return text.split(PATH_SHELL_MARK)[1]?.split(delimiter) ?? [];
  } catch {
    return [];
  }
}

async function pathRegistryRead(key: string): Promise<string[]> {
  try {
    const child = Bun.spawn(['reg', 'query', key, '/v', 'Path'], {
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'ignore',
      timeout: PATH_SHELL_TIMEOUT_MS,
    });

    const line = (await new Response(child.stdout).text()).split(/\r?\n/u).find((each) => /\sREG_(EXPAND_)?SZ\s/u.test(each)) ?? '';
    const value = line.replace(/^.*?REG_(EXPAND_)?SZ\s+/u, '');

    return value.replace(/%([^%]+)%/gu, (whole, name: string) => process.env[name] ?? whole).split(delimiter);
  } catch {
    return [];
  }
}

export async function pathProgramsLoad(): Promise<void> {
  const home = homedir();

  const found = process.platform === 'win32'
    ? [
      ...await pathRegistryRead('HKCU\\Environment'),
      ...await pathRegistryRead('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment'),
      join(process.env.APPDATA ?? join(home, 'AppData', 'Roaming'), 'npm'),
      join(process.env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'), 'Microsoft', 'WinGet', 'Links'),
      join(home, '.bun', 'bin'),
      join(home, 'scoop', 'shims'),
    ]
    : [
      ...await pathShellRead(),
      '/opt/homebrew/bin',
      '/usr/local/bin',
      join(home, '.bun', 'bin'),
      join(home, '.local', 'bin'),
    ];

  const current = (process.env.PATH ?? '').split(delimiter);
  const all = [...new Set([...current, ...found].map((each) => each.trim()).filter(Boolean))];

  process.env.PATH = all.join(delimiter);
}
