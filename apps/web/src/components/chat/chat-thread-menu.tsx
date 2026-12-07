import { DropdownMenu } from '@miolo/ui';
import { Archive, Copy, FileText, Maximize2, Pencil, Square, SquarePen } from 'lucide-react';
import { use } from 'react';
import { createPortal } from 'react-dom';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './chat-talk.module.css';
import { ChatThreadsContext } from './chat-threads-context';
import type { ChatThreadRef } from '../../types/chat.types';

interface ChatThreadMenuProps {
  thread: ChatThreadRef;
  at: { x: number; y: number };
  onRename: () => void;
  onClose: () => void;
}

export function ChatThreadMenu({ thread, at, onRename, onClose }: ChatThreadMenuProps) {
  const threads = use(ChatThreadsContext);
  const target = { instanceId: thread.instanceId, botId: thread.botId, conversationId: thread.conversationId };

  const answering = threads.talks.find((talk) => talk.endedAt === null && talk.conversationId === thread.conversationId
    && talk.to.instanceId === thread.instanceId && talk.to.botId === thread.botId);

  return createPortal(
    <span className={styles.menu} style={{ left: at.x, top: at.y }}>
      <DropdownMenu
        open
        align="start"
        items={[
          { label: `Copy thread id · ${thread.botName}/t-${thread.conversationId}`, icon: <Copy size={14} />, onSelect: () => void navigator.clipboard.writeText(`${thread.botName}/t-${thread.conversationId}`) },
          { label: 'Open large', icon: <Maximize2 size={14} />, onSelect: () => threads.open(thread, false) },
          { label: 'Rename', icon: <Pencil size={14} />, keepsFocus: true, onSelect: onRename },
          { label: 'Write in this thread', icon: <SquarePen size={14} />, separatorBefore: true, onSelect: () => threads.open(thread, true) },
          { label: 'Summarise in main chat', icon: <FileText size={14} />, onSelect: () => void rpc.bots.threadSummary(target).catch(() => undefined) },
          ...(answering ? [{ label: 'Stop', icon: <Square size={14} />, separatorBefore: true, onSelect: () => void rpc.bots.talkStop({ deliveryId: answering.deliveryId }).catch(() => undefined) }] : []),
          { label: 'Archive', icon: <Archive size={14} />, destructive: true, separatorBefore: !answering, onSelect: () => void rpc.bots.archiveThread(target).catch(() => undefined) },
        ]}
        label={thread.name}
        trigger={<span className={styles.menuAnchor} />}
        onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}
      />
    </span>,
    document.body,
  );
}
