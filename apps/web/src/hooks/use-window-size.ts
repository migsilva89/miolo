import { useState } from 'react';
import { spaceWindowSizes } from '../types/space.types';
import type { PointerEvent as ReactPointerEvent } from 'react';

const WINDOW_SIZE_KEY = 'miolo.window-size';

function windowSizesRead() {
  try {
    return spaceWindowSizes.parse(JSON.parse(localStorage.getItem(WINDOW_SIZE_KEY) ?? '{}'));
  } catch {
    return spaceWindowSizes.parse({});
  }
}

export function useWindowSize(kind: string, isOpen: boolean) {
  const [sizes, setSizes] = useState(windowSizesRead);
  const size = isOpen ? sizes[kind] ?? null : null;

  const onGripDown = (event: ReactPointerEvent<HTMLElement>) => {
    const frame = event.currentTarget.closest<HTMLElement>('[role="dialog"]') ?? document.getElementById(event.currentTarget.dataset.frame ?? '');

    if (!frame) {
      return;
    }

    event.preventDefault();

    const start = { x: event.clientX, y: event.clientY, width: frame.offsetWidth, height: frame.offsetHeight };
    let next = { width: start.width, height: start.height };

    frame.dataset.resizing = '';
    event.currentTarget.setPointerCapture(event.pointerId);

    const windowSizeMove = (move: PointerEvent) => {
      if (move.buttons === 0) {
        windowSizeUp();

        return;
      }

      next = { width: start.width + (move.clientX - start.x) * 2, height: start.height + (move.clientY - start.y) * 2 };
      frame.style.setProperty('--space-w', `${next.width}px`);
      frame.style.setProperty('--space-h', `${next.height}px`);
    };

    const windowSizeUp = () => {
      delete frame.dataset.resizing;
      window.removeEventListener('pointermove', windowSizeMove);
      window.removeEventListener('pointerup', windowSizeUp);
      window.removeEventListener('pointercancel', windowSizeUp);
      const saved = { ...windowSizesRead(), [kind]: next };

      localStorage.setItem(WINDOW_SIZE_KEY, JSON.stringify(saved));
      setSizes(saved);
    };

    window.addEventListener('pointermove', windowSizeMove);
    window.addEventListener('pointerup', windowSizeUp);
    window.addEventListener('pointercancel', windowSizeUp);
  };

  return { size, onGripDown };
}
