import { BOT_NO_SPACE } from '@miolo/contracts';
import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { InstanceSummary } from '@miolo/contracts';

const OPEN_TODOS_REFRESH_MS = 10_000;

export function useOpenTodos(instance: InstanceSummary | null) {
  const [open, setOpen] = useState<Partial<Record<string, number>>>({});
  const instanceId = instance && instance.id !== BOT_NO_SPACE ? instance.id : null;
  const botKey = instanceId ? instance?.bots.map((bot) => bot.id).join('\n') ?? '' : '';

  useEffect(() => {
    if (instanceId === null) {
      return;
    }

    let alive = true;
    const ids = botKey ? botKey.split('\n') : [];

    const openTodosLoad = async () => {
      const loaded = await Promise.all(ids.map(async (botId) => {
        const todos = await rpc.todos.list({ instanceId, botId }).catch(() => []);

        return [botId, todos.filter((todo) => !todo.isDone).length] as const;
      }));

      if (alive) {
        setOpen(Object.fromEntries(loaded.filter(([, count]) => count > 0)));
      }
    };

    void openTodosLoad();

    const timer = setInterval(() => void openTodosLoad(), OPEN_TODOS_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botKey]);

  return open;
}
