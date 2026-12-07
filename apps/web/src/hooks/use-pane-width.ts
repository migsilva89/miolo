import { useState } from 'react';
import { spaceSideWidth } from '../types/space.types';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

const PANE_WIDTH_MIN = 360;

const PANE_CHAT_MIN = 320;

const PANE_WIDTH_KEY = 'miolo.side.width';

function paneWidthStored() {
  try {
    return spaceSideWidth.parse(JSON.parse(localStorage.getItem(PANE_WIDTH_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

const PANE_KEY_STEP = 24;

export function usePaneWidth() {
  const [width, setWidth] = useState<number | null>(paneWidthStored);

  const keepWidth = (next: number) => {
    localStorage.setItem(PANE_WIDTH_KEY, JSON.stringify(next));
    setWidth(next);
  };

  const paneNow = (handle: HTMLElement) => width ?? handle.nextElementSibling?.getBoundingClientRect().width ?? PANE_WIDTH_MIN;

  const paneMax = (handle: HTMLElement) => {
    const chat = handle.previousElementSibling?.getBoundingClientRect().width ?? 0;

    return Math.max(PANE_WIDTH_MIN, paneNow(handle) + chat - PANE_CHAT_MIN);
  };

  const paneClamp = (wanted: number, max: number) => Math.round(Math.min(max, Math.max(PANE_WIDTH_MIN, wanted)));

  const onHandleDown = (event: ReactPointerEvent<HTMLElement>) => {
    const handle = event.currentTarget;
    const startX = event.clientX;
    const max = paneMax(handle);
    const start = paneNow(handle);
    const frame = handle.closest<HTMLElement>('[role="dialog"]');
    let next = start;

    event.preventDefault();

    if (frame) {
      frame.dataset.resizing = '';
    }
    event.currentTarget.setPointerCapture(event.pointerId);

    const paneMove = (move: PointerEvent) => {
      if (move.buttons === 0) {
        paneUp();

        return;
      }

      next = paneClamp(start + startX - move.clientX, max);
      handle.parentElement?.style.setProperty('--pane-w', `${next}px`);
      handle.nextElementSibling?.setAttribute('data-sized', '');
    };

    const paneUp = () => {
      if (frame) {
        delete frame.dataset.resizing;
      }

      window.removeEventListener('pointermove', paneMove);
      window.removeEventListener('pointerup', paneUp);
      window.removeEventListener('pointercancel', paneUp);
      keepWidth(next);
    };

    window.addEventListener('pointermove', paneMove);
    window.addEventListener('pointerup', paneUp);
    window.addEventListener('pointercancel', paneUp);
  };

  const onHandleKey = (event: ReactKeyboardEvent<HTMLElement>) => {
    const step = { ArrowLeft: PANE_KEY_STEP, ArrowRight: -PANE_KEY_STEP }[event.key];

    if (step !== undefined) {
      event.preventDefault();
      keepWidth(paneClamp(paneNow(event.currentTarget) + step, paneMax(event.currentTarget)));
    }
  };

  return { width, min: PANE_WIDTH_MIN, onHandleDown, onHandleKey };
}
