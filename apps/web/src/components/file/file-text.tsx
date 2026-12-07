import { useEffect, useState } from 'react';
import { MediaText } from '../media/media-text';
import styles from '../media/media.module.css';
import type { MediaTextKind } from '../../types/media.types';

interface FileTextProps {
  url: string;
  kind: MediaTextKind;
}

export function FileText({ url, kind }: FileTextProps) {
  const [text, setText] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;

    void fetch(url).then(async (response) => (response.ok ? response.text() : null), () => null).then((loaded) => {
      if (alive) {
        setText(loaded);
      }
    });

    return () => {
      alive = false;
    };
  }, [url]);

  if (text === undefined) {
    return null;
  }

  return text === null ? <p className={styles.muted}>Miolo could not read this file.</p> : <MediaText kind={kind} text={text} />;
}
