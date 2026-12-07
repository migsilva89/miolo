import { ArrowUpRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ArtifactFrame } from './artifact-frame';
import styles from './artifact.module.css';
import { artifactIsHtml } from './artifact.utils';
import type { ArtifactSummary } from '@miolo/contracts';

interface ArtifactChatInlineProps {
  instanceId: string;
  artifact: ArtifactSummary;
  onOpen?: (artifact: ArtifactSummary) => void;
  onLink: (url: string) => void;
}

export function ArtifactChatInline({ instanceId, artifact, onOpen, onLink }: ArtifactChatInlineProps) {
  const [html, setHtml] = useState<string | null>(null);
  const { id, version } = artifact;

  useEffect(() => {
    let alive = true;

    void rpc.artifacts.get({
      instanceId,
      artifactId: id,
      version,
    }).then((loaded) => {
      if (alive && artifactIsHtml(loaded.spec)) {
        setHtml(loaded.spec.html);
      }
    }, () => undefined);

    return () => {
      alive = false;
    };
  }, [instanceId, id, version]);

  return (
    <div className={styles.chatInline}>
      <div className={styles.chatInlineHead}>
        <span className={styles.emoji}>{artifact.emoji}</span>
        <strong className={styles.chatInlineTitle}>{artifact.title}</strong>
        {onOpen ? (
          <button
            className={styles.version}
            type="button"
            onClick={() => onOpen(artifact)}
          >Open in Artifacts <ArrowUpRight size={13} /></button>
        ) : null}
      </div>
      {html === null ? null : (
        <ArtifactFrame
          html={html}
          title={artifact.title}
          onLink={onLink}
          onPreviewOpen={onOpen ? () => onOpen(artifact) : undefined}
        />
      )}
    </div>
  );
}
