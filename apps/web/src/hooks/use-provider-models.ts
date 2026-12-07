import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { ProviderModel } from '@miolo/contracts';

export function useProviderModels() {
  const [models, setModels] = useState<ProviderModel[]>([]);

  useEffect(() => {
    void rpc.providers.models().then(setModels);
  }, []);

  return models;
}
