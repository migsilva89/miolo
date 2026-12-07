import { Button, Dialog, DialogContent } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatMarkdown } from '../chat/chat-markdown';
import styles from './panel-chat.module.css';

interface PanelAttachmentTextProps {
  instanceId: string;
  fileId: string;
  name: string;
  text: string;
  isMarkdown: boolean;
  onGone: () => void;
}

export function PanelAttachmentText({ instanceId, fileId, name, text, isMarkdown, onGone }: PanelAttachmentTextProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        className={styles.attachmentFile}
        title="Open"
        type="button"
        onClick={() => setIsOpen(true)}
      >{name}</button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className={styles.reader} title={name}>
          <div className={styles.readerText}>
            {isMarkdown ? <ChatMarkdown text={text} /> : <pre className={styles.readerPlain}>{text}</pre>}
          </div>
          <div className={styles.readerActions}>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void rpc.media.save({ instanceId, fileId }).catch(onGone)}
            >Save to Downloads</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
