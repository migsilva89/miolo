import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { SettingsGetResult } from '@miolo/contracts';

export function useSettings(instanceId: string) {
  const [settings, setSettings] = useState<SettingsGetResult | null>(null);

  const reload = async () => {
    setSettings(await rpc.settings.get({ instanceId }));
  };

  useEffect(() => {
    void rpc.settings.get({ instanceId }).then(setSettings);
  }, [instanceId]);

  return { settings, reload };
}
