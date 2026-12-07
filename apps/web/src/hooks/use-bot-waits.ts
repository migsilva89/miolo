import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { BotWait } from '@miolo/contracts';

const WAITS_REFRESH_MS = 3000;

export function useBotWaits(instanceId: string, botId: string, conversationId: number | undefined, isOn: boolean) {
  const [waits, setWaits] = useState<BotWait[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;

    if (!isOn) {
      return undefined;
    }

    const waitsLoad = async () => {
      const loaded = await rpc.bots.waits({
        instanceId,
        botId,
        conversationId,
      }).catch(() => null);

      if (alive && loaded) {
        setWaits(loaded);
      }
    };

    void waitsLoad();

    const timer = setInterval(() => void waitsLoad(), WAITS_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botId, conversationId, isOn, tick]);

  const cancel = async (waitId: string) => {
    setWaits((shown) => shown.filter((wait) => wait.id !== waitId));
    await rpc.bots.cancelWait({
      instanceId,
      botId,
      conversationId,
      waitId,
    }).catch(() => undefined);
    setTick((count) => count + 1);
  };

  return { waits: isOn ? waits : [], cancel };
}
