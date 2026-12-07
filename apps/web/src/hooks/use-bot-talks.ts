import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { BotTalk } from '@miolo/contracts';

const BOT_TALKS_RETRY_MS = 1500;

export function useBotTalks(): BotTalk[] {
  const [talks, setTalks] = useState<BotTalk[]>([]);

  useEffect(() => {
    const watching = new AbortController();

    const talksWatch = async (): Promise<void> => {
      for await (const frame of await rpc.bots.watchTalks(undefined, { signal: watching.signal })) {
        setTalks(frame);
      }
    };

    const talksKeep = async (): Promise<void> => {
      await talksWatch().catch(() => undefined);

      if (!watching.signal.aborted) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, BOT_TALKS_RETRY_MS);
        });
        await talksKeep();
      }
    };

    void talksKeep();

    return () => watching.abort();
  }, []);

  return talks;
}
