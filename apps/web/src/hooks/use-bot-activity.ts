import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { BotChat, BotSubagent } from '@miolo/contracts';

const ACTIVITY_REFRESH_MS = 3000;

export function useBotActivity(instanceId: string, botId: string, subagent: string | null) {
  const [chat, setChat] = useState<BotChat | null>(null);
  const [subagents, setSubagents] = useState<BotSubagent[]>([]);

  useEffect(() => {
    let alive = true;

    const activityLoad = async () => {
      const [loaded, agents] = await Promise.all([
        (subagent ? rpc.bots.subagentChat({
          instanceId,
          botId,
          name: subagent,
        }) : rpc.bots.history({ instanceId, botId })).catch(() => null),
        rpc.bots.subagents({ instanceId, botId }).catch(() => []),
      ]);

      if (alive) {
        setChat(loaded);
        setSubagents(agents);
      }
    };

    void activityLoad();

    const timer = setInterval(() => void activityLoad(), ACTIVITY_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botId, subagent]);

  return { chat, subagents };
}
