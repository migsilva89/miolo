import { createHash } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { SYSTEM_LOGIN_LABEL, SYSTEM_LOGIN_RUN_KEY } from './system.constants';

function systemLoginLabel(dataDir: string): string {
  return process.env.MIOLO_DATA_DIR ? `${SYSTEM_LOGIN_LABEL}.${createHash('sha256').update(dataDir).digest('hex').slice(0, 8)}` : SYSTEM_LOGIN_LABEL;
}

function systemLoginPlistPath(label: string): string {
  return join(homedir(), 'Library', 'LaunchAgents', `${label}.plist`);
}

function systemLoginXml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function systemLoginPlist(label: string, command: string[], dataDir: string): string {
  const environment = process.env.MIOLO_DATA_DIR
    ? `  <key>EnvironmentVariables</key>\n  <dict><key>MIOLO_DATA_DIR</key><string>${systemLoginXml(dataDir)}</string></dict>\n`
    : '';

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    `  <key>Label</key><string>${systemLoginXml(label)}</string>`,
    `  <key>ProgramArguments</key>\n  <array>${command.map((part) => `<string>${systemLoginXml(part)}</string>`).join('')}</array>`,
    '  <key>RunAtLoad</key><true/>',
    `${environment}</dict>`,
    '</plist>',
    '',
  ].join('\n');
}

async function systemLoginReg(args: string[]): Promise<boolean> {
  const run = Bun.spawn(['reg', ...args], {
    stdout: 'ignore',
    stderr: 'ignore',
    windowsHide: true,
  });

  return await run.exited === 0;
}

export function systemLoginSupported(): boolean {
  return process.platform === 'darwin' || process.platform === 'win32';
}

export async function systemLoginIsOn(dataDir: string): Promise<boolean> {
  const label = systemLoginLabel(dataDir);

  if (process.platform === 'darwin') {
    return Bun.file(systemLoginPlistPath(label)).exists();
  }

  if (process.platform === 'win32') {
    return systemLoginReg(['query', SYSTEM_LOGIN_RUN_KEY, '/v', label]);
  }

  return false;
}

export async function systemLoginSet(dataDir: string, command: string[], on: boolean): Promise<boolean> {
  const label = systemLoginLabel(dataDir);

  if (process.platform === 'darwin') {
    const path = systemLoginPlistPath(label);

    if (!on) {
      await rm(path, { force: true });
      return true;
    }

    await mkdir(join(homedir(), 'Library', 'LaunchAgents'), { recursive: true });
    await writeFile(path, systemLoginPlist(label, command, dataDir));

    return true;
  }

  if (process.platform === 'win32') {
    const line = command.map((part) => `"${part}"`).join(' ');

    return on
      ? systemLoginReg(['add', SYSTEM_LOGIN_RUN_KEY, '/v', label, '/t', 'REG_SZ', '/d', line, '/f'])
      : systemLoginReg(['delete', SYSTEM_LOGIN_RUN_KEY, '/v', label, '/f']);
  }

  return false;
}

export async function systemLoginKeep(dataDir: string, command: string[]): Promise<void> {
  if (await systemLoginIsOn(dataDir)) {
    await systemLoginSet(dataDir, command, true);
  }
}
