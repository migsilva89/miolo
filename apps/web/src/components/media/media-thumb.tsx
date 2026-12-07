import { FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { MEDIA_THUMB_BYTES_MAX } from './media.constants';
import styles from './media.module.css';
import { mediaKind } from './media.utils';
import type { MediaFile } from '@miolo/contracts';

interface MediaThumbProps {
  instanceId: string;
  file: MediaFile;
}

export function MediaThumb({ instanceId, file }: MediaThumbProps) {
  const [url, setUrl] = useState<string | null>(null);
  const isImage = mediaKind(file.mediaType) === 'image' && file.size <= MEDIA_THUMB_BYTES_MAX;

  useEffect(() => {
    if (!isImage) {
      return;
    }

    let alive = true;

    void rpc.media.read({ instanceId, fileId: file.id }).then((loaded) => {
      if (alive) {
        setUrl(`data:${loaded.mediaType};base64,${loaded.data}`);
      }
    }, () => undefined);

    return () => {
      alive = false;
    };
  }, [instanceId, file.id, isImage]);

  return (
    <span className={styles.thumb}>
      {url ? <img alt="" src={url} /> : <FileText size={14} />}
    </span>
  );
}
