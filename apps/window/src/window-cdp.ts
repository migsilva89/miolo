import { browserCdpAnswer } from '@miolo/contracts';
import { session, webContents } from 'electron';
import { setTimeout as windowCdpWait } from 'node:timers/promises';
import type { BrowserCdpAnswer, BrowserCdpMessage } from '@miolo/contracts';
import type { WebContents } from 'electron';

const WINDOW_CDP_TIMEOUT_MS = 15_000;

const WINDOW_CDP_VERSION = '1.3';

// How long after a bot's last action what a page does still counts as the bot's doing.
const WINDOW_CDP_ACTED_MS = 5000;

const windowCdpActs = new Map<number, number>();

export function windowCdpIsActing({ id }: WebContents): boolean {
  return Date.now() - (windowCdpActs.get(id) ?? 0) < WINDOW_CDP_ACTED_MS;
}

export function windowCdpTab(webviewId: number): WebContents | null {
  const contents = webContents.fromId(webviewId);

  return contents && !contents.isDestroyed() && contents.getType() === 'webview' && contents.session !== session.defaultSession ? contents : null;
}

// A bot's clicks, typing and pictures reach a space's browser as real input, through Electron's debugger inside this
// process. No debugging port is opened, and only the main page may ask, for a tab of a space's browser.
export async function windowCdpRun({ webviewId, method, params }: BrowserCdpMessage['browserCdp']): Promise<BrowserCdpAnswer> {
  const contents = windowCdpTab(webviewId);

  if (!contents) {
    return { result: null, error: 'This tab is gone; call browser_tabs to see the open ones.' };
  }

  try {
    if (!contents.debugger.isAttached()) {
      contents.debugger.attach(WINDOW_CDP_VERSION);
      contents.once('destroyed', () => windowCdpActs.delete(webviewId));
    }

    windowCdpActs.set(webviewId, Date.now());

    const result: unknown = await Promise.race([
      contents.debugger.sendCommand(method, params),
      windowCdpWait(WINDOW_CDP_TIMEOUT_MS, null, { ref: false }).then(() => {
        throw new Error('The page did not answer in time. It may be showing a message the owner has to close.');
      }),
    ]);

    return browserCdpAnswer.parse({ result, error: null });
  } catch (error) {
    return { result: null, error: error instanceof Error ? error.message : String(error) };
  }
}
