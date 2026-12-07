import { DOCK_EVENT, dockEvent } from '@miolo/contracts';
import { useEffect, useEffectEvent } from 'react';

export function useDockOpen(onOpen: (instanceId: string, botId?: string) => void) {
  const dockOpenRun = useEffectEvent(onOpen);

  useEffect(() => {
    const dockOpenAsked = (event: Event) => {
      const detail = dockEvent.safeParse(event instanceof CustomEvent ? event.detail : null).data;

      if (detail?.do === 'open') {
        dockOpenRun(detail.instanceId, detail.botId);
      }
    };

    addEventListener(DOCK_EVENT, dockOpenAsked);

    return () => removeEventListener(DOCK_EVENT, dockOpenAsked);
  }, []);
}
