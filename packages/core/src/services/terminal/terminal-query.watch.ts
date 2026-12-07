import { TERMINAL_SCROLLBACK, TERMINAL_WATCH_GATHER_MS, TERMINAL_WATCH_QUIET_MS } from './terminal.constants';
import { terminalFind } from './terminal.utils';
import type * as TerminalTypes from '../../types/terminal.types';
import type { TerminalFrame } from '@miolo/contracts';

export async function* terminalQueryWatch(
  deps: TerminalTypes.TerminalServiceDeps,
  { terminalId, signal }: TerminalTypes.TerminalWatchParams,
): AsyncGenerator<TerminalFrame> {
  const session = terminalFind(deps, terminalId);
  const watching = new AbortController();

  signal?.addEventListener('abort', () => watching.abort(), { once: true });

  yield { kind: 'screen', data: session.copy.serialize({ scrollback: TERMINAL_SCROLLBACK }) };

  if (!session.isRunning) {
    yield { kind: 'exit', code: session.exitCode };

    return;
  }

  let isCancelled = false;

  yield* new ReadableStream<TerminalFrame>({
    start(controller) {
      let gathered = '';
      let timer: ReturnType<typeof setTimeout> | null = null;
      let lastSent = 0;

      const terminalFlush = () => {
        timer = null;

        if (gathered.length > 0) {
          controller.enqueue({ kind: 'output', data: gathered });
          gathered = '';
          lastSent = Date.now();
        }
      };

      const terminalListener: TerminalTypes.TerminalListener = (frame) => {
        if (frame.kind !== 'output') {
          terminalFlush();
          controller.enqueue(frame);
          watching.abort();

          return;
        }

        gathered += frame.data;

        if (Date.now() - lastSent > TERMINAL_WATCH_QUIET_MS) {
          terminalFlush();
        } else {
          timer ??= setTimeout(terminalFlush, TERMINAL_WATCH_GATHER_MS);
        }
      };

      session.listeners.add(terminalListener);
      watching.signal.addEventListener('abort', () => {
        session.listeners.delete(terminalListener);

        if (timer) {
          clearTimeout(timer);
        }

        if (!isCancelled) {
          controller.close();
        }
      }, { once: true });
    },
    cancel() {
      isCancelled = true;
      watching.abort();
    },
  });
}
