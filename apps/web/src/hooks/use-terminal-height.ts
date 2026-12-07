import { useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

const TERMINAL_HEIGHT_KEY = 'miolo.terminal-height';

const TERMINAL_HEIGHT_DEFAULT = 0.4;

const TERMINAL_HEIGHT_MIN = 0.15;

const TERMINAL_HEIGHT_MAX = 0.85;

function terminalHeightRead() {
  const stored = Number(localStorage.getItem(TERMINAL_HEIGHT_KEY));

  return stored >= TERMINAL_HEIGHT_MIN && stored <= TERMINAL_HEIGHT_MAX ? stored : TERMINAL_HEIGHT_DEFAULT;
}

export function useTerminalHeight() {
  const [share, setShare] = useState(terminalHeightRead);

  const onDividerDown = (event: ReactPointerEvent<HTMLElement>) => {
    const column = event.currentTarget.parentElement;

    if (!column) {
      return;
    }

    event.preventDefault();

    const box = column.getBoundingClientRect();
    const frame = column.closest<HTMLElement>('[role="dialog"]');
    let next = share;

    if (frame) {
      frame.dataset.resizing = '';
    }
    event.currentTarget.setPointerCapture(event.pointerId);

    const terminalHeightMove = (move: PointerEvent) => {
      if (move.buttons === 0) {
        terminalHeightUp();

        return;
      }

      next = Math.min(TERMINAL_HEIGHT_MAX, Math.max(TERMINAL_HEIGHT_MIN, (box.bottom - move.clientY) / box.height));
      setShare(next);
    };

    const terminalHeightUp = () => {
      if (frame) {
        delete frame.dataset.resizing;
      }

      removeEventListener('pointermove', terminalHeightMove);
      removeEventListener('pointerup', terminalHeightUp);
      removeEventListener('pointercancel', terminalHeightUp);
      localStorage.setItem(TERMINAL_HEIGHT_KEY, String(next));
    };

    addEventListener('pointermove', terminalHeightMove);
    addEventListener('pointerup', terminalHeightUp);
    addEventListener('pointercancel', terminalHeightUp);
  };

  return { share, onDividerDown };
}
