import { useEffect, useId, useState } from 'react';
import styles from './artifact.module.css';
import { artifactMermaid } from './artifact.utils';

interface ArtifactMermaidProps {
  code: string;
  caption?: string;
}

export function ArtifactMermaid({ code, caption }: ArtifactMermaidProps) {
  const id = useId().replaceAll(':', '');
  const [drawn, setDrawn] = useState<{ code: string; svg: string | null } | null>(null);

  useEffect(() => {
    let alive = true;

    void artifactMermaid(`artifact-${id}`, code).then((svg) => {
      if (alive) {
        setDrawn({ code, svg });
      }
    });

    return () => {
      alive = false;
    };
  }, [id, code]);

  const svg = drawn?.code === code ? drawn.svg : null;

  return (
    <figure className={styles.diagram}>
      {drawn?.code === code && svg === null ? <pre className={styles.diagramCode}>{code}</pre> : null}
      {svg ? <img alt={caption ?? 'Diagram'} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} /> : null}
      {caption ? <figcaption className={styles.muted}>{caption}</figcaption> : null}
    </figure>
  );
}
