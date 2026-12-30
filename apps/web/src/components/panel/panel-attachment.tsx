import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatLightbox } from '../chat/chat-lightbox';
import { PanelAttachmentText } from './panel-attachment-text';
import { panelAttachmentUrl } from './panel-attachment.utils';
import styles from './panel-chat.module.css';
import type { BotAttachment } from '@miolo/contracts';

const PANEL_ATTACHMENT_TRIES = 5;

const PANEL_ATTACHMENT_RETRY_MS = 3000;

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
  const [tries, setTries] = useState(0);
  const isMedia = /^(?:video|audio|image)\//u.test(attachment.mediaType);
  const isWindow = window.mioloWindow !== undefined;

  const address = panelAttachmentUrl({
    instanceId,
    botId,
    conversationId,
    attachmentId: attachment.id,
  });

  useEffect(() => {
    if (isMedia) {
      return undefined;
    }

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
  }, [instanceId, botId, conversationId, attachment.id, isText, isMedia]);

  const imageFailed = async () => {
    const answer = await fetch(address).catch(() => null);

    if (answer?.status === 404) {
      setIsGone(true);
    } else if (tries < PANEL_ATTACHMENT_TRIES) {
      setTimeout(() => setTries(tries + 1), PANEL_ATTACHMENT_RETRY_MS);
    }
  };

  if (isGone) {
    return <span className={styles.attachmentGone}>{`${attachment.name} (deleted)`}</span>;
  }

  if (attachment.mediaType.startsWith('video/')) {
    return (
      <video
        controls
        className={styles.attachmentMedia}
        preload="metadata"
        src={address}
      >
        <track kind="captions" />
      </video>
    );
  }

  if (attachment.mediaType.startsWith('audio/')) {
    return (
      <audio
        controls
        className={styles.attachmentAudio}
        preload="metadata"
        src={address}
      >
        <track kind="captions" />
      </audio>
    );
  }

  if (attachment.mediaType.startsWith('image/')) {
    return (
      <ChatLightbox
        alt={attachment.name}
        className={styles.attachmentImage}
        key={tries}
        src={address}
        onFailed={() => void imageFailed()}
      />
    );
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

  if (!isWindow) {
    return (
      <a
        className={styles.attachmentFile}
        download={attachment.name}
        href={address}
      >{attachment.name}</a>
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
