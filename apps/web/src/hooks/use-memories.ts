import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { MemoryItem, MemoryList } from '@miolo/contracts';

const MEMORIES_REFRESH_MS = 4000;

export function useMemories(instanceId: string, botId: string | null) {
  const [list, setList] = useState<MemoryList | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;

    const memoriesLoad = async () => {
      const loaded = await rpc.memories.list({ instanceId, botId }).catch(() => null);

      if (alive && loaded) {
        setList(loaded);
      }
    };

    void memoriesLoad();

    const timer = setInterval(() => void memoriesLoad(), MEMORIES_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botId, round]);

  const refresh = () => setRound((count) => count + 1);
  const target = { instanceId, botId };

  return {
    list,
    save: async (text: string, memoryId: string | null, always: boolean | null) => {
      await rpc.memories.save({
        ...target,
        text,
        memoryId,
        always,
      }).catch(() => undefined);
      refresh();
    },
    giveBack: async (memory: MemoryItem) => {
      await rpc.memories.giveBack({ ...target, memoryId: memory.id }).catch(() => undefined);
      refresh();
    },
    remove: async (memoryIds: string[]) => {
      await rpc.memories.remove({ ...target, memoryIds }).catch(() => undefined);
      refresh();
    },
  };
}
