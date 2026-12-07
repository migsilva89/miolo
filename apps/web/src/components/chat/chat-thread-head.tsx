import { Tooltip } from '@miolo/ui';
import { Archive, FileText, Pencil, Square, Users } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatCopyId } from './chat-copy-id';
import { chatTabsFocus } from './chat-tabs.utils';
import styles from './chat-thread-head.module.css';
import type { BotConversation, BotTalk } from '@miolo/contracts';

interface ChatThreadHeadProps {
  instanceId: string;
  botId: string;
  botName: string;
  conversation: BotConversation | undefined;
  isCompact: boolean;
  talks: BotTalk[];
  onArchived: (conversationId: number) => void;
}

export function ChatThreadHead({ conversation, ...props }: ChatThreadHeadProps) {
  return conversation && !props.isCompact ? <ChatThreadHeadShown conversation={conversation} {...props} /> : null;
}

interface ChatThreadHeadShownProps extends ChatThreadHeadProps {
  conversation: BotConversation;
}

function ChatThreadHeadShown({ instanceId, botId, botName, conversation, talks, onArchived }: ChatThreadHeadShownProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const target = { instanceId, botId, conversationId: conversation.id };
  const id = `${botName}/t-${conversation.id}`;

  const answering = talks.find((talk) => talk.endedAt === null && talk.conversationId === conversation.id
    && talk.to.instanceId === instanceId && talk.to.botId === botId);

  const renameSave = () => {
    const name = editing?.trim() ?? '';

    setEditing(null);

    if (name !== '' && name !== conversation.name) {
      void rpc.bots.renameThread({ ...target, name }).catch(() => setSaid('Could not rename this thread.'));
    }
  };

  const actions = [
    { label: 'Rename', icon: <Pencil size={14} />, onClick: () => setEditing(conversation.name) },
    {
      label: 'Summarise in main chat',
      icon: <FileText size={14} />,
      onClick: () => void rpc.bots.threadSummary(target).then(() => setSaid('Summary asked for in the main chat'), () => setSaid('Could not ask for a summary.')),
    },
    ...(answering ? [{ label: 'Stop', icon: <Square size={14} />, onClick: () => void rpc.bots.talkStop({ deliveryId: answering.deliveryId }).catch(() => undefined) }] : []),
    {
      label: 'Archive',
      icon: <Archive size={14} />,
      onClick: () => void rpc.bots.archiveThread(target).then(() => onArchived(conversation.id), () => setSaid('Could not archive this thread.')),
    },
  ];

  return (
    <div className={styles.head}>
      <Users className={styles.icon} size={14} />
      {editing === null ? <span className={styles.name}>{conversation.name}</span> : (
        <input
          data-keeps-escape
          aria-label="Thread name"
          className={styles.rename}
          maxLength={80}
          ref={chatTabsFocus}
          value={editing}
          onBlur={renameSave}
          onChange={(event) => setEditing(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              renameSave();
            } else if (event.key === 'Escape') {
              event.stopPropagation();
              setEditing(null);
            }
          }}
        />
      )}
      {conversation.thread ? <span className={styles.with}>with {conversation.thread.other.name}</span> : null}
      <span className={styles.id}>{id}</span>
      <ChatCopyId text={id} />
      {said === null ? null : <output className={styles.said}>{said}</output>}
      <span className={styles.actions}>
        {actions.map((action) => (
          <Tooltip
            content={action.label}
            key={action.label}
            side="bottom"
          >
            <button
              aria-label={action.label}
              className={styles.action}
              data-danger={action.label === 'Archive' || action.label === 'Stop' || undefined}
              type="button"
              onClick={action.onClick}
            >{action.icon}</button>
          </Tooltip>
        ))}
      </span>
    </div>
  );
}
