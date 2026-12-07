import { DOCK_EVENT, dockEvent } from '@miolo/contracts';
import { useEffect, useEffectEvent, useState } from 'react';
import { DOCK_LEAVE_MS, DOCK_OPEN_REST_MS, DOCK_STRIP } from '../components/dock/dock.constants';
import { dockSend } from '../components/dock/dock.utils';
import type { DockHoverParams, DockPointer } from '../types/dock.types';

export function useDockHover({ settings, isHeld, onPointer, onShortcut, onAway }: DockHoverParams) {
  const [isOver, setIsOver] = useState(false);
  const [isCatching, setIsCatching] = useState(false);
  const [isShown, setIsShown] = useState(false);
  const [isForced, setIsForced] = useState(false);
  const isOpen = !settings.hide || isShown;

  const dockHoverOnParts = ({ x, y, isInside }: DockPointer) => {
    const parts = isInside && isOpen ? [...document.querySelectorAll('[data-dock-hit], [data-radix-popper-content-wrapper]')] : [];

    return parts.some((part) => {
      const box = part.getBoundingClientRect();

      return x >= box.left - 6 && x <= box.right + 6 && y >= box.top - 6 && y <= box.bottom + 6;
    });
  };

  const dockHoverOnStrip = ({ x, y, isInside }: DockPointer) => {
    const zones = {
      right: x >= innerWidth - DOCK_STRIP.zone && Math.abs(y - innerHeight / 2) <= DOCK_STRIP.zoneLength / 2,
      left: x <= DOCK_STRIP.zone && Math.abs(y - innerHeight / 2) <= DOCK_STRIP.zoneLength / 2,
      bottom: y >= innerHeight - DOCK_STRIP.zone && Math.abs(x - innerWidth / 2) <= DOCK_STRIP.zoneLength / 2,
      top: y <= DOCK_STRIP.zone && Math.abs(x - innerWidth / 2) <= DOCK_STRIP.zoneLength / 2,
    };

    return isInside && settings.strip && zones[settings.edge];
  };

  const dockHoverMove = useEffectEvent((pointer: DockPointer) => {
    const isOnParts = dockHoverOnParts(pointer);
    const isHit = isOnParts || dockHoverOnStrip(pointer);

    setIsOver(isHit);
    setIsCatching(isOnParts);

    if (isHit) {
      setIsForced(false);
    }

    onPointer(pointer);
  });

  const dockHoverShortcut = useEffectEvent(onShortcut);

  const dockHoverAway = useEffectEvent(onAway);

  useEffect(() => {
    const dockHoverDom = (event: PointerEvent) => dockHoverMove({
      x: event.clientX,
      y: event.clientY,
      isInside: true,
    });

    const dockHoverOut = () => dockHoverMove({
      x: -1,
      y: -1,
      isInside: false,
    });

    const dockHoverWindow = (event: Event) => {
      const detail = dockEvent.safeParse(event instanceof CustomEvent ? event.detail : null).data;

      if (detail?.do === 'pointer') {
        dockHoverMove({
          x: detail.x * innerWidth / detail.width,
          y: detail.y * innerHeight / detail.height,
          isInside: detail.isInside,
        });
      }

      if (detail?.do === 'shortcut') {
        dockHoverShortcut();
      }
    };

    document.addEventListener('pointermove', dockHoverDom);
    document.documentElement.addEventListener('mouseleave', dockHoverOut);
    addEventListener(DOCK_EVENT, dockHoverWindow);

    return () => {
      document.removeEventListener('pointermove', dockHoverDom);
      document.documentElement.removeEventListener('mouseleave', dockHoverOut);
      removeEventListener(DOCK_EVENT, dockHoverWindow);
    };
  }, []);

  useEffect(() => {
    if (isOver && (!settings.hide || isShown)) {
      return;
    }

    if (isOver) {
      const opening = setTimeout(() => setIsShown(true), DOCK_OPEN_REST_MS);

      return () => clearTimeout(opening);
    }

    const closing = setTimeout(() => {
      dockHoverAway();

      if (!isHeld && !isForced) {
        setIsShown(false);
      }
    }, DOCK_LEAVE_MS);

    return () => clearTimeout(closing);
  }, [isOver, isShown, isHeld, isForced, settings.hide]);

  useEffect(() => {
    dockSend({ dock: { do: 'catch', on: isCatching } });
  }, [isCatching]);

  const toggle = () => {
    setIsForced(!isShown);
    setIsShown(!isShown);
  };

  return { isOver, isOpen, toggle };
}
