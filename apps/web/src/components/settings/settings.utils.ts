import { windowText } from '@miolo/contracts';
import type { OutsideSetup } from '@miolo/contracts';

const SETTINGS_KB = 1024;

export function settingsSize(size: number): string {
  if (size < SETTINGS_KB * SETTINGS_KB) {
    return `${Math.max(1, Math.round(size / SETTINGS_KB))} KB`;
  }

  if (size < SETTINGS_KB ** 3) {
    return `${(size / SETTINGS_KB ** 2).toFixed(size < 10 * SETTINGS_KB ** 2 ? 1 : 0)} MB`;
  }

  return `${(size / SETTINGS_KB ** 3).toFixed(1)} GB`;
}

export function settingsCanPickFolder(): boolean {
  return window.mioloWindow !== undefined;
}

export async function settingsPickFolder(): Promise<string | null> {
  return windowText.parse(await window.mioloWindow?.tell({ folderAsk: true }).catch(() => null));
}

function settingsOutsideQuote(part: string): string {
  return /^[\w./:@=-]+$/u.test(part) ? part : `"${part}"`;
}

export function settingsOutsideLines({ command, dataDir }: OutsideSetup) {
  const run = command.map(settingsOutsideQuote).join(' ');
  const env = dataDir === null ? '' : settingsOutsideQuote(`MIOLO_DATA_DIR=${dataDir}`);

  return [
    { agent: 'Claude Code', line: `claude mcp add miolo --scope user ${env ? `-e ${env} ` : ''}-- ${run}` },
    { agent: 'Codex', line: `codex mcp add miolo ${env ? `--env ${env} ` : ''}-- ${run}` },
  ];
}
