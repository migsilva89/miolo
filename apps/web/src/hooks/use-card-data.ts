import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { CardData } from '@miolo/contracts';

const CARD_DATA_REFRESH_MS = 60_000;

const cardDataLast = new Map<string, CardData>();

export function useCardData(instanceId: string, reason: string, dataAt: number | null) {
  const [loaded, setLoaded] = useState<{ instanceId: string; data: CardData } | null>(null);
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
        setLoaded({ instanceId, data: fresh });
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

  const data = loaded?.instanceId === instanceId ? loaded.data : cardDataLast.get(instanceId) ?? null;

  return { data, failure };
}
