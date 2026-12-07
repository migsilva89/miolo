import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { ProviderList, ProviderModel } from '@miolo/contracts';

const PROVIDERS_POLL_MS = 1000;

export function useProviders() {
  const [list, setList] = useState<ProviderList | null>(null);
  const [models, setModels] = useState<ProviderModel[]>([]);
  const pending = list?.session?.status === 'pending';

  const reload = async () => {
    const [nextList, nextModels] = await Promise.all([
      rpc.providers.list(),
      rpc.providers.models(),
    ]);

    setList(nextList);
    setModels(nextModels);
  };

  useEffect(() => {
    const providersLoad = () => {
      void Promise.all([
        rpc.providers.list(),
        rpc.providers.models(),
      ]).then(([nextList, nextModels]) => {
        setList(nextList);
        setModels(nextModels);
      });
    };

    providersLoad();

    if (!pending) {
      return undefined;
    }

    const timer = setInterval(providersLoad, PROVIDERS_POLL_MS);

    return () => clearInterval(timer);
  }, [pending]);

  return { list, models, reload };
}
