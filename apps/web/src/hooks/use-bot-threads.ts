import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { BotThread } from '@miolo/contracts';

const THREADS_REFRESH_MS = 3000;

export function useBotThreads(instanceId: string, botId: string): BotThread[] {
  const [threads, setThreads] = useState<BotThread[]>([]);

  useEffect(() => {
    let alive = true;

    const threadsLoad = async () => {
      const loaded = await rpc.bots.threads({ instanceId, botId }).catch(() => null);

      if (alive && loaded) {
        setThreads(loaded);
      }
    };

    void threadsLoad();

    const timer = setInterval(() => void threadsLoad(), THREADS_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botId]);

  return threads;
}
