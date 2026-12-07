import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { BotSummary } from '@miolo/contracts';

export function useBotDirectory(): Map<string, BotSummary> {
  const [bots, setBots] = useState<Map<string, BotSummary>>(new Map());

  useEffect(() => {
    let alive = true;

    void rpc.instances.list().then((instances) => {
      if (alive) {
        setBots(new Map(instances.flatMap((instance) => instance.bots.map((bot) => [`${instance.id}/${bot.id}`, bot] as const))));
      }
    }, () => undefined);

    return () => {
      alive = false;
    };
  }, []);

  return bots;
}
