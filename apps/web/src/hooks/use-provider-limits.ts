import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { ProviderLimits } from '@miolo/contracts';

const PROVIDER_LIMITS_POLL_MS = 60_000;

export function useProviderLimits() {
  const [limits, setLimits] = useState<ProviderLimits[]>([]);

  useEffect(() => {
    const providerLimitsLoad = () => {
      if (document.visibilityState === 'visible') {
        void rpc.providers.limits().then(setLimits, () => undefined);
      }
    };

    providerLimitsLoad();

    const timer = setInterval(providerLimitsLoad, PROVIDER_LIMITS_POLL_MS);

    document.addEventListener('visibilitychange', providerLimitsLoad);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', providerLimitsLoad);
    };
  }, []);

  return limits;
}
