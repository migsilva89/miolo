import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { ArtifactSummary } from '@miolo/contracts';

const ARTIFACTS_REFRESH_MS = 2000;

export function useArtifacts(instanceId: string) {
  const [artifacts, setArtifacts] = useState<ArtifactSummary[] | null>(null);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    let alive = true;

    const artifactsLoad = async () => {
      const list = await rpc.artifacts.list({ instanceId }).catch(() => null);

      if (alive && list) {
        setArtifacts((shown) => (JSON.stringify(shown) === JSON.stringify(list) ? shown : list));
      }
    };

    void artifactsLoad();

    const timer = setInterval(() => void artifactsLoad(), ARTIFACTS_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, asked]);

  const refresh = () => setAsked((count) => count + 1);

  return { artifacts, refresh };
}
