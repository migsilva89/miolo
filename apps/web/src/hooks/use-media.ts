import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { MediaFile } from '@miolo/contracts';

const MEDIA_REFRESH_MS = 2000;

export function useMedia(instanceId: string) {
  const [files, setFiles] = useState<MediaFile[] | null>(null);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    let alive = true;

    const mediaLoad = async () => {
      const list = await rpc.media.list({ instanceId }).catch(() => null);

      if (alive && list) {
        setFiles((shown) => (JSON.stringify(shown) === JSON.stringify(list) ? shown : list));
      }
    };

    void mediaLoad();

    const timer = setInterval(() => void mediaLoad(), MEDIA_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, asked]);

  const refresh = () => setAsked((count) => count + 1);

  return { files, refresh };
}
