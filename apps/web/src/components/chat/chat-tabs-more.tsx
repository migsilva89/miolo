import { Popover, PopoverContent, PopoverTrigger, Tooltip } from '@miolo/ui';
import { ChevronDown, GitBranch, MessageSquare, Pencil, RotateCcw, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatCopyId } from './chat-copy-id';
import { ChatTabsConfirm } from './chat-tabs-confirm';
import styles from './chat-tabs.module.css';
import { chatTabsFocus } from './chat-tabs.utils';
import { ChatThreadMenu } from './chat-thread-menu';
import { chatThreadRef } from './chat.utils';
import type { BotCloseMemoryChoice, BotConversation, BotThread } from '@miolo/contracts';

interface ChatTabsMoreProps {
  instanceId: string;
  botId: string;
  botName: string;
  conversations: BotConversation[];
  hiddenCount: number;
  activeId: number | null;
  onOpen: (conversationId: number) => void;
  onDelete: (conversationId: number, memory: BotCloseMemoryChoice | undefined) => void;
  onRename: (conversationId: number, name: string) => void;
  onStartOver: (isBusy: boolean, memory: BotCloseMemoryChoice | undefined) => void;
  threads: BotThread[];
  onThread: (thread: BotThread) => void;
}

export function ChatTabsMore({
  instanceId, botId, botName, conversations, hiddenCount, activeId, onOpen, onDelete, onRename, onStartOver, threads, onThread,
}: ChatTabsMoreProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [threadMenu, setThreadMenu] = useState<{ key: string; x: number; y: number } | null>(null);
  const [threadEditing, setThreadEditing] = useState<{ key: string; name: string } | null>(null);
  const [isArchivedOpen, setIsArchivedOpen] = useState(false);
  const open = threads.filter((thread) => !thread.archived);
  const archived = threads.filter((thread) => thread.archived);

  const threadSave = (thread: BotThread) => {
    const name = threadEditing?.name.trim() ?? '';
    const ref = chatThreadRef(thread);

    setThreadEditing(null);

    if (name !== '' && name !== thread.name) {
      void rpc.bots.renameThread({
        instanceId: ref.instanceId,
        botId: ref.botId,
        conversationId: ref.conversationId,
        name,
      }).catch(() => undefined);
    }
  };

  const chatTabsMoreSave = () => {
    const name = editing?.name.trim() ?? '';

    if (editing && name !== '') {
      onRename(editing.id, name);
    }

    setEditing(null);
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        setConfirming(null);
        setEditing(null);
      }}
    >
      <Tooltip content="All conversations" side="bottom">
        <PopoverTrigger asChild>
          <button
            aria-label={hiddenCount > 0 ? `More conversations, ${hiddenCount} not in tabs` : 'All conversations'}
            className={styles.more}
            type="button"
          >
            {hiddenCount > 0 ? <span className={styles.count}>{hiddenCount} more</span> : null}
            <ChevronDown size={14} />
          </button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent
        align="start"
        aria-label="Conversations"
        className={styles.menu}
        side="bottom"
      >
        <ul className={styles.list}>
          {conversations.map((conversation) => {
            const Icon = conversation.parentId === null ? MessageSquare : GitBranch;
            const isConfirming = confirming === conversation.id;
            const edited = editing?.id === conversation.id ? editing : null;

            return (
              <li
                className={styles.row}
                data-shown={conversation.id === activeId || undefined}
                key={conversation.id}
              >
                {isConfirming ? (
                  <ChatTabsConfirm
                    botId={botId}
                    botName={botName}
                    conversation={conversation}
                    instanceId={instanceId}
                    onCancel={() => setConfirming(null)}
                    onConfirm={(memory) => {
                      setConfirming(null);

                      if (conversation.isRoot) {
                        setIsOpen(false);
                        onStartOver(conversation.busy, memory);
                      } else {
                        onDelete(conversation.id, memory);
                      }
                    }}
                  />
                ) : null}
                {edited ? (
                  <span className={styles.rowOpen}>
                    <Icon size={13} />
                    <input
                      data-keeps-escape
                      aria-label="Conversation name"
                      className={styles.rowRename}
                      maxLength={80}
                      ref={chatTabsFocus}
                      value={edited.name}
                      onBlur={chatTabsMoreSave}
                      onChange={(event) => setEditing({ id: conversation.id, name: event.target.value })}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          chatTabsMoreSave();
                        } else if (event.key === 'Escape') {
                          event.stopPropagation();
                          setEditing(null);
                        }
                      }}
                    />
                  </span>
                ) : null}
                {isConfirming || edited ? null : (
                  <>
                    <button
                      className={styles.rowOpen}
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onOpen(conversation.id);
                      }}
                    >
                      <Icon size={13} />
                      <span className={styles.rowName}>{conversation.name}</span>
                      {conversation.busy ? <span aria-label="Working" className={styles.busy} /> : null}
                    </button>
                    <ChatCopyId className={styles.rowTool} text={`${botName}/t-${conversation.id}`} />
                    <button
                      aria-label={`Rename ${conversation.name}`}
                      className={styles.rowTool}
                      type="button"
                      onClick={() => setEditing({ id: conversation.id, name: conversation.name })}
                    ><Pencil size={13} /></button>
                    <Tooltip content={conversation.isRoot ? `Start ${conversation.name} over` : `Close ${conversation.name}`} side="right">
                      <button
                        aria-label={conversation.isRoot ? `Start ${conversation.name} over` : `Close ${conversation.name}`}
                        className={styles.rowTool}
                        data-safe={conversation.isRoot || undefined}
                        type="button"
                        onClick={() => setConfirming(conversation.id)}
                      >{conversation.isRoot ? <RotateCcw size={13} /> : <Trash2 size={13} />}</button>
                    </Tooltip>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {open.length > 0 ? (
          <>
            <p className={styles.section}>With other bots</p>
            <ul className={styles.list}>
              {open.map((thread) => {
                const key = `${thread.side}/${thread.other.instanceId}/${thread.other.botId}/${thread.conversationId}`;
                const ref = chatThreadRef(thread);

                return (
                  <li
                    className={styles.row}
                    data-shown={(thread.side === 'received' && thread.conversationId === activeId) || undefined}
                    key={key}
                  >
                    {threadEditing?.key === key ? (
                      <span className={styles.rowOpen}>
                        <Users size={13} />
                        <input
                          data-keeps-escape
                          data-menu-focus
                          aria-label="Thread name"
                          className={styles.rowRename}
                          maxLength={80}
                          ref={chatTabsFocus}
                          value={threadEditing.name}
                          onBlur={() => threadSave(thread)}
                          onChange={(event) => setThreadEditing({ key, name: event.target.value })}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              threadSave(thread);
                            } else if (event.key === 'Escape') {
                              event.stopPropagation();
                              setThreadEditing(null);
                            }
                          }}
                        />
                      </span>
                    ) : (
                      <button
                        className={styles.rowOpen}
                        title={`${ref.botName}/t-${thread.conversationId}`}
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          onThread(thread);
                        }}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          setThreadMenu({
                            key,
                            x: event.clientX,
                            y: event.clientY,
                          });
                        }}
                      >
                        <Users size={13} />
                        <span className={styles.rowName}>{thread.name}</span>
                        <span className={styles.rowWith}>{thread.side === 'sent' ? 'to' : 'from'} {thread.other.name}</span>
                        {thread.busy ? <span aria-label="Working" className={styles.busy} /> : null}
                      </button>
                    )}
                    {threadEditing?.key === key ? null : (
                      <ChatCopyId className={styles.rowTool} text={`${ref.botName}/t-${thread.conversationId}`} />
                    )}
                    {threadMenu?.key === key ? (
                      <ChatThreadMenu
                        at={threadMenu}
                        thread={ref}
                        onClose={() => setThreadMenu(null)}
                        onRename={() => setThreadEditing({ key, name: thread.name })}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
        {archived.length > 0 ? (
          <>
            <button
              data-fold
              aria-expanded={isArchivedOpen}
              className={styles.section}
              type="button"
              onClick={() => setIsArchivedOpen(!isArchivedOpen)}
            >Archived ({archived.length})</button>
            {isArchivedOpen ? (
              <ul className={styles.list}>
                {archived.map((thread) => {
                  const ref = chatThreadRef(thread);

                  return (
                    <li className={styles.row} key={`${thread.side}/${thread.other.instanceId}/${thread.other.botId}/${thread.conversationId}`}>
                      <span className={styles.rowOpen} title={`${ref.botName}/t-${thread.conversationId}`}>
                        <Users size={13} />
                        <span className={styles.rowName}>{thread.name}</span>
                        <span className={styles.rowWith}>{thread.side === 'sent' ? 'to' : 'from'} {thread.other.name}</span>
                      </span>
                      <Tooltip content="Restore" side="bottom">
                        <button
                          data-safe
                          aria-label={`Restore ${thread.name}`}
                          className={styles.rowTool}
                          type="button"
                          onClick={() => void rpc.bots.restoreThread({
                            instanceId: ref.instanceId,
                            botId: ref.botId,
                            conversationId: ref.conversationId,
                          }).catch(() => undefined)}
                        ><RotateCcw size={13} /></button>
                      </Tooltip>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
