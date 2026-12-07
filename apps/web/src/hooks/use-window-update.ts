import { UPDATE_EVENT, updateReady } from '@miolo/contracts';
import { useEffect, useState } from 'react';
import type { UpdateNote } from '@miolo/contracts';

export function useWindowUpdate() {
  const [update, setUpdate] = useState<{ version: string; notes: UpdateNote[] } | null>(null);

  useEffect(() => {
    const heard = (event: Event) => {
      const ready = updateReady.safeParse(event instanceof CustomEvent ? event.detail : null);

      if (ready.success) {
        setUpdate(ready.data);
      }
    };

    window.addEventListener(UPDATE_EVENT, heard);
    window.__electrobunSendToHost?.({ updateAsk: true });

    return () => window.removeEventListener(UPDATE_EVENT, heard);
  }, []);

  return {
    version: update?.version ?? null,
    notes: update?.notes ?? [],
    restart: () => window.__electrobunSendToHost?.({ updateApply: true }),
  };
}
