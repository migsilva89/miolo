import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatLightbox } from '../chat/chat-lightbox';
import { PanelAttachmentText } from './panel-attachment-text';
import styles from './panel-chat.module.css';
import type { BotAttachment } from '@miolo/contracts';

interface PanelAttachmentProps {
  instanceId: string;
  botId: string;
  conversationId?: number;
  attachment: BotAttachment;
}

export function PanelAttachment({ instanceId, botId, conversationId, attachment }: PanelAttachmentProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const isMarkdown = attachment.mediaType === 'text/markdown' || /\.(?:md|markdown)$/iu.test(attachment.name);
  const isText = isMarkdown || attachment.mediaType.startsWith('text/') || attachment.mediaType === 'application/json' || /\.(?:txt|csv|json|log)$/iu.test(attachment.name);
  const [isGone, setIsGone] = useState(false);

  useEffect(() => {
    let alive = true;

    void rpc.bots.attachment({
      instanceId,
      botId,
      conversationId,
      attachmentId: attachment.id,
    }).then((loaded) => {
      if (!alive) {
        return;
      }

      setUrl(`data:${loaded.mediaType};base64,${loaded.data}`);
      setText(isText ? new TextDecoder().decode(Uint8Array.from(atob(loaded.data), (char) => char.charCodeAt(0))) : null);
    }, () => {
      if (alive) {
        setIsGone(true);
      }
    });

    return () => {
      alive = false;
    };
  }, [instanceId, botId, conversationId, attachment.id, isText]);

  if (isGone) {
    return <span className={styles.attachmentGone}>{`${attachment.name} (deleted)`}</span>;
  }

  if (attachment.mediaType.startsWith('image/')) {
    return url ? (
      <ChatLightbox
        alt={attachment.name}
        className={styles.attachmentImage}
        src={url}
      />
    ) : <span>{attachment.name}</span>;
  }

  if (isText && text !== null) {
    return (
      <PanelAttachmentText
        fileId={attachment.id}
        instanceId={instanceId}
        isMarkdown={isMarkdown}
        name={attachment.name}
        text={text}
        onGone={() => setIsGone(true)}
      />
    );
  }

  return url ? (
    <button
      className={styles.attachmentFile}
      title="Save to Downloads"
      type="button"
      onClick={() => void rpc.media.save({ instanceId, fileId: attachment.id }).catch(() => setIsGone(true))}
    >{attachment.name}</button>
  ) : <span>{attachment.name}</span>;
}
