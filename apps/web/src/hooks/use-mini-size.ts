import { useState } from 'react';
import { homeMiniSize } from '../types/home.types';
import type { HomeMiniSize } from '../types/home.types';
import type { PointerEvent as ReactPointerEvent } from 'react';

const MINI_SIZE_KEY = 'miolo.mini.size';

const MINI_SIZE_DEFAULT = { width: 360, height: 400 };

const MINI_SIZE_MIN = { width: 320, height: 240 };

const MINI_SIZE_MAX_SHARE = 0.8;

function miniSizeRead(): HomeMiniSize {
  try {
    return homeMiniSize.parse(JSON.parse(localStorage.getItem(MINI_SIZE_KEY) ?? 'null'));
  } catch {
    return MINI_SIZE_DEFAULT;
  }
}

function miniSizeClamp({ width, height }: HomeMiniSize): HomeMiniSize {
  return {
    width: Math.round(Math.max(MINI_SIZE_MIN.width, Math.min(width, innerWidth * MINI_SIZE_MAX_SHARE))),
    height: Math.round(Math.max(MINI_SIZE_MIN.height, Math.min(height, innerHeight * MINI_SIZE_MAX_SHARE))),
  };
}

export function useMiniSize(onShift: (dx: number) => void) {
  const [size, setSize] = useState(() => miniSizeClamp(miniSizeRead()));

  const onGripDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const start = { x: event.clientX, y: event.clientY, ...size };
    let next = size;

    event.currentTarget.setPointerCapture(event.pointerId);

    const miniSizeMove = (move: PointerEvent) => {
      if (move.buttons === 0) {
        miniSizeUp();

        return;
      }

      const sized = miniSizeClamp({ width: start.width + move.clientX - start.x, height: start.height + move.clientY - start.y });

      onShift((sized.width - next.width) / 2);
      next = sized;
      setSize(sized);
    };

    const miniSizeUp = () => {
      removeEventListener('pointermove', miniSizeMove);
      removeEventListener('pointerup', miniSizeUp);
      removeEventListener('pointercancel', miniSizeUp);
      localStorage.setItem(MINI_SIZE_KEY, JSON.stringify(next));
    };

    addEventListener('pointermove', miniSizeMove);
    addEventListener('pointerup', miniSizeUp);
    addEventListener('pointercancel', miniSizeUp);
  };

  return { size, onGripDown };
}
