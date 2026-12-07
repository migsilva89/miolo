import { CHROME_CALL_MS, CHROME_SESSION, CHROME_SETUP, CHROME_TEXT_MAX } from './chrome.constants';
import type { ChromeOutcome, ChromeState } from '../../types/chrome.types';

const chromeState: ChromeState = { found: null };

async function chromeLocate(): Promise<string | null> {
  const direct = Bun.which('agent-browser');

  if (direct || process.platform === 'win32') {
    return direct;
  }

  const shell = Bun.spawn([process.env.SHELL ?? '/bin/zsh', '-lic', 'command -v agent-browser'], {
    stdout: 'pipe',
    stderr: 'ignore',
    stdin: 'ignore',
  });

  const timer = setTimeout(() => shell.kill(), 10_000);
  const said = await new Response(shell.stdout).text();

  clearTimeout(timer);

  return said.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('/')).at(-1) ?? null;
}

export function chromeFind(): Promise<string | null> {
  chromeState.found ??= chromeLocate().catch(() => null);

  return chromeState.found;
}

export async function chromeRun(program: string, args: string[], signal?: AbortSignal): Promise<ChromeOutcome> {
  const run = Bun.spawn([program, '--auto-connect', '--session', CHROME_SESSION, ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
    stdin: 'ignore',
    signal,
    timeout: CHROME_CALL_MS,
    windowsHide: true,
  });

  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ]);

  const text = `${out}${err}`.trim();

  if (code !== 0) {
    const isUnreachable = /failed to connect|could not connect|ECONNREFUSED|DevToolsActivePort|no running chrome|auto-connect/iu.test(text);

    return { text: isUnreachable ? `Chrome could not be reached. ${CHROME_SETUP}\n${text.slice(0, 500)}` : text.slice(0, 2_000) || 'Chrome did not answer.', isError: true };
  }

  return { text: text.slice(0, CHROME_TEXT_MAX) || 'Done.', isError: false };
}
