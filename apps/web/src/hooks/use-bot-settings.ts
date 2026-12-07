import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { BotSettings } from '@miolo/contracts';

export function useBotSettings(instanceId: string, botId: string) {
  const [settings, setSettings] = useState<BotSettings | null>(null);

  useEffect(() => {
    void rpc.bots.settings.get({ instanceId, botId }).then(setSettings);
  }, [instanceId, botId]);

  return settings;
}
