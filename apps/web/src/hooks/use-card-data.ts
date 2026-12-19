import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { CardDataRead } from '@miolo/contracts';

const CARD_DATA_REFRESH_MS = 60_000;

const cardDataLast = new Map<string, CardDataRead>();

export function useCardData(instanceId: string, reason: string, dataAt: number | null) {
  const [loaded, setLoaded] = useState<{ instanceId: string; read: CardDataRead } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let asked = 0;
    let shown = 0;

    const cardDataLoad = async () => {
      asked += 1;

      const ask = asked;

      try {
        const fresh = await rpc.cards.data({ instanceId });

        if (ask < shown) {
          return;
        }

        shown = ask;
        cardDataLast.set(instanceId, fresh);
        setLoaded({ instanceId, read: fresh });
        setFailure(null);
      } catch (error) {
        if (ask >= shown) {
          setFailure(error instanceof Error ? error.message : String(error));
        }
      }
    };

    void cardDataLoad();

    const timer = setInterval(() => void cardDataLoad(), CARD_DATA_REFRESH_MS);

    return () => {
      clearInterval(timer);
      shown = Number.POSITIVE_INFINITY;
    };
  }, [instanceId, reason, dataAt]);

  const read = loaded?.instanceId === instanceId ? loaded.read : cardDataLast.get(instanceId) ?? null;

  return { data: read?.data ?? null, at: read?.at ?? null, failure };
}
