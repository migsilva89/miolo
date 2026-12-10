import { ArrowUpRight } from 'lucide-react';
import { artifactToolOutput } from '../../types/artifact.types';
import { chatOpenUrl } from '../chat/chat.utils';
import { ArtifactChatInline } from './artifact-chat-inline';
import { ARTIFACT_TOOL_NAME } from './artifact.constants';
import styles from './artifact.module.css';
import type { ArtifactSummary, BotToolCall } from '@miolo/contracts';

interface ArtifactChatCardProps {
  instanceId: string;
  tool: BotToolCall;
  isInline: boolean;
  onOpen?: (artifact: ArtifactSummary) => void;
  onLink?: (url: string) => void;
}

export function ArtifactChatCard({ instanceId, tool, isInline, onOpen, onLink }: ArtifactChatCardProps) {
  if (tool.status !== 'done' || !ARTIFACT_TOOL_NAME.test(tool.name) || tool.output === null) {
    return null;
  }

  const parsed = artifactToolOutput.safeParse(tool.output);

  if (!parsed.success) {
    return null;
  }

  const artifact = parsed.data;

  if (isInline && artifact.kind === 'html') {
    return (
      <ArtifactChatInline
        artifact={artifact}
        instanceId={instanceId}
        key={`${artifact.id}@${artifact.version}`}
        onLink={onLink ?? chatOpenUrl}
        onOpen={onOpen}
      />
    );
  }

  const made = artifact.version === 1 ? 'Made' : `Changed · v${artifact.version}`;

  return (
    <button
      className={styles.chatCard}
      disabled={!onOpen}
      type="button"
      onClick={() => onOpen?.(artifact)}
    >
      <span className={styles.emoji}>{artifact.emoji}</span>
      <span className={styles.chatCardText}>
        <strong>{artifact.title}</strong>
        <span>{made} · {{ html: 'page', blocks: 'artifact', whiteboard: 'whiteboard' }[artifact.kind]}</span>
      </span>
      {onOpen ? <ArrowUpRight size={15} /> : null}
    </button>
  );
}
