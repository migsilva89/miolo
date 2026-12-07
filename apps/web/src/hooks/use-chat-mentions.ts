import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';

export function useChatMentions(instanceId: string, botId: string) {
  const [mentions, setMentions] = useState<{ bots: string[]; skills: string[] }>({ bots: [], skills: [] });

  useEffect(() => {
    let alive = true;

    void Promise.all([
      rpc.instances.list().catch(() => []),
      rpc.bots.skillCatalog({ instanceId, botId }).catch(() => []),
    ]).then(([instances, skills]) => {
      if (alive) {
        setMentions({
          bots: [...new Set(instances.flatMap((instance) => instance.bots.filter((bot) => bot.id !== botId).map((bot) => bot.name)))],
          skills: [...new Set(skills.filter((skill) => skill.isActive).map((skill) => skill.name))],
        });
      }
    });

    return () => {
      alive = false;
    };
  }, [instanceId, botId]);

  return mentions;
}
