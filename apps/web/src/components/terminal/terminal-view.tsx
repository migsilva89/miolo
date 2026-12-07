import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { Terminal } from '@xterm/xterm';
import { useEffect, useRef } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './terminal.module.css';

const TERMINAL_VIEW_RESIZE_MS = 120;

const TERMINAL_VIEW_THEME = {
  background: '#00000000',
  foreground: '#e8e6e3',
  cursor: '#f2c28b',
  cursorAccent: '#141312',
  selectionBackground: '#f2c28b44',
};

interface TerminalViewProps {
  terminalId: string;
}

export function TerminalView({ terminalId }: TerminalViewProps) {
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = holder.current;

    if (!node) {
      return;
    }

    const screen = new Terminal({
      allowTransparency: true,
      cursorBlink: true,
      cursorStyle: 'bar',
      fontFamily: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
      fontSize: 13,
      macOptionIsMeta: true,
      scrollback: 5000,
      theme: TERMINAL_VIEW_THEME,
    });

    const fit = new FitAddon();
    const watching = new AbortController();
    let pending = '';
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    screen.loadAddon(fit);
    screen.loadAddon(new WebLinksAddon((_event, url) => void rpc.system.openUrl({ url })));
    screen.open(node);
    fit.fit();

    const terminalViewSend = () => {
      const data = pending;

      pending = '';
      void rpc.terminals.write({ terminalId, data }).catch(() => undefined);
    };

    const typing = screen.onData((data) => {
      if (pending.length === 0) {
        queueMicrotask(terminalViewSend);
      }

      pending += data;
    });

    const terminalViewResize = () => {
      fit.fit();
      void rpc.terminals.resize({
        terminalId,
        cols: screen.cols,
        rows: screen.rows,
      }).catch(() => undefined);
    };

    const sizing = new ResizeObserver(() => {
      if (resizeTimer) {
        clearTimeout(resizeTimer);
      }

      resizeTimer = setTimeout(terminalViewResize, TERMINAL_VIEW_RESIZE_MS);
    });

    sizing.observe(node);
    terminalViewResize();

    const terminalViewWatch = async () => {
      for await (const frame of await rpc.terminals.watch({ terminalId }, { signal: watching.signal })) {
        if (frame.kind === 'screen') {
          screen.reset();
          screen.write(frame.data);
        } else if (frame.kind === 'output') {
          screen.write(frame.data);
        } else {
          screen.write(`\r\n\u001B[2m[process exited${frame.code === null ? '' : ` with ${frame.code}`}]\u001B[0m\r\n`);
        }
      }
    };

    void terminalViewWatch().catch(() => undefined);
    screen.focus();

    return () => {
      watching.abort();
      sizing.disconnect();
      typing.dispose();

      if (resizeTimer) {
        clearTimeout(resizeTimer);
      }

      screen.dispose();
    };
  }, [terminalId]);

  return <div className={styles.view} ref={holder} />;
}
