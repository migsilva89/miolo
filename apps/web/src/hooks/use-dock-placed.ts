import { DOCK_EVENT, dockEvent } from '@miolo/contracts';
import { useEffect, useState } from 'react';
import type { DockEdge } from '@miolo/contracts';

export function useDockPlaced(): DockEdge | null {
  const [edge, setEdge] = useState<DockEdge | null>(null);

  useEffect(() => {
    const dockPlacedHeard = (event: Event) => {
      const detail = dockEvent.safeParse(event instanceof CustomEvent ? event.detail : null).data;

      if (detail?.do === 'placed') {
        setEdge(detail.edge);
      }
    };

    addEventListener(DOCK_EVENT, dockPlacedHeard);

    return () => removeEventListener(DOCK_EVENT, dockPlacedHeard);
  }, []);

  return edge;
}
