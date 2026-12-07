import { DropdownMenu } from '@miolo/ui';
import { Archive, Copy, FileText, Pencil, Square, X } from 'lucide-react';
import { use } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './chat-talk.module.css';
import { ChatThreadsContext } from './chat-threads-context';
import type { BotConversation } from '@miolo/contracts';

interface ChatTabsMenuProps {
  instanceId: string;
  botId: string;
  botName: string;
  conversation: BotConversation;
  at: { x: number; y: number };
  onCopied: (said: string) => void;
  onRename: () => void;
  onThreadClose: (conversationId: number) => void;
  onClose: () => void;
}

export function ChatTabsMenu({ instanceId, botId, botName, conversation, at, onCopied, onRename, onThreadClose, onClose }: ChatTabsMenuProps) {
  const { talks } = use(ChatThreadsContext);
  const id = `${botName}/t-${conversation.id}`;
  const target = { instanceId, botId, conversationId: conversation.id };

  const answering = talks.find((talk) => talk.endedAt === null && talk.conversationId === conversation.id
    && talk.to.instanceId === instanceId && talk.to.botId === botId);

  const copy = {
    label: `Copy id · ${id}`,
    icon: <Copy size={14} />,
    onSelect: () => void navigator.clipboard.writeText(id).then(() => onCopied(`Copied ${id}`), () => onCopied('Could not copy: the clipboard refused')),
  };

  const rename = { label: 'Rename', icon: <Pencil size={14} />, keepsFocus: true, onSelect: onRename };

  const threadItems = conversation.thread ? [
    { label: 'Summarise in main chat', icon: <FileText size={14} />, separatorBefore: true, onSelect: () => void rpc.bots.threadSummary(target).catch(() => undefined) },
    ...(answering ? [{ label: 'Stop', icon: <Square size={14} />, onSelect: () => void rpc.bots.talkStop({ deliveryId: answering.deliveryId }).catch(() => undefined) }] : []),
    {
      label: 'Archive',
      icon: <Archive size={14} />,
      destructive: true,
      onSelect: () => void rpc.bots.archiveThread(target).then(() => onThreadClose(conversation.id), () => onCopied('Could not archive this thread.')),
    },
    { label: 'Close tab', icon: <X size={14} />, separatorBefore: true, onSelect: () => onThreadClose(conversation.id) },
  ] : [];

  return (
    <span className={styles.menu} style={{ left: at.x, top: at.y }}>
      <DropdownMenu
        open
        align="start"
        items={[copy, rename, ...threadItems]}
        label={conversation.name}
        trigger={<span className={styles.menuAnchor} />}
        onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}
      />
    </span>
  );
}
