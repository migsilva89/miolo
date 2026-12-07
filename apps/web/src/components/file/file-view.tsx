import { useEffect, useState } from 'react';
import styles from '../media/media.module.css';
import { mediaKind, mediaSize, mediaTextKind } from '../media/media.utils';
import { FileOther } from './file-other';
import { FileText } from './file-text';
import { fileNameOf } from './file.utils';
import type { FileHead } from '../../types/file.types';
import type { ReactNode } from 'react';

interface FileViewProps {
  url: string;
  end?: ReactNode;
}

export function FileView({ url, end = null }: FileViewProps) {
  const [head, setHead] = useState<FileHead | null>(null);
  const name = fileNameOf(url);

  useEffect(() => {
    let alive = true;

    void fetch(url, { method: 'HEAD' }).then((response) => {
      if (!alive) {
        return;
      }

      setHead(response.ok ? {
        state: 'ready',
        type: response.headers.get('content-type')?.split(';')[0] ?? '',
        size: Number(response.headers.get('content-length') ?? 0),
      } : {
        state: 'failed',
        failure: response.status === 404 ? 'This file is no longer there.' : 'Miolo could not open this file.',
      });
    }, () => {
      if (alive) {
        setHead({ state: 'failed', failure: 'Miolo could not open this file.' });
      }
    });

    return () => {
      alive = false;
    };
  }, [url]);

  const body = () => {
    if (!head) {
      return null;
    }

    if (head.state === 'failed') {
      return (
        <FileOther
          detail={head.failure}
          name={name}
        />
      );
    }

    const kind = mediaKind(head.type);

    if (kind === 'image') {
      return (
        <img
          alt={name}
          className={styles.image}
          src={url}
        />
      );
    }

    if (kind === 'pdf') {
      return (
        <iframe
          className={styles.pdf}
          src={url}
          title={name}
        />
      );
    }

    if (kind === 'video') {
      return (
        // oxlint-disable-next-line jsx-a11y/media-has-caption -- the owner's own files have no caption track.
        <video
          controls
          className={styles.video}
          src={url}
        />
      );
    }

    if (kind === 'audio') {
      return (
        // oxlint-disable-next-line jsx-a11y/media-has-caption -- the owner's own files have no caption track.
        <audio
          controls
          className={styles.audio}
          src={url}
        />
      );
    }

    if (mediaTextKind(kind)) {
      return (
        <FileText
          kind={kind}
          url={url}
        />
      );
    }

    return (
      <FileOther
        detail={`${head.type || 'Unknown type'} · ${mediaSize(head.size)} · Miolo cannot show this file here.`}
        name={name}
        url={url}
      />
    );
  };

  return (
    <div className={styles.pane}>
      <div className={styles.head}>
        <span className={styles.headText}><span className={styles.title}>{name}</span></span>
        {end}
      </div>
      <div className={styles.body}>{body()}</div>
    </div>
  );
}
