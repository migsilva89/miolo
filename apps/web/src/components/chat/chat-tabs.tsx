import { Tooltip } from '@miolo/ui';
import { GitBranch, MessageSquare, Plus, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatTabsAction } from './chat-tabs-action';
import { ChatTabsMenu } from './chat-tabs-menu';
import { ChatTabsMore } from './chat-tabs-more';
import styles from './chat-tabs.module.css';
import { chatTabsDropSide, chatTabsFocus, chatTabsMoved, chatTabsSplit } from './chat-tabs.utils';
import type { BotCloseMemoryChoice, BotConversation, BotThread } from '@miolo/contracts';
import type { ReactNode } from 'react';

interface ChatTabsProps {
  instanceId: string;
  botId: string;
  botName: string;
  conversations: BotConversation[];
  activeId: number | null;
  failure: string | null;
  isCompact: boolean;
  onOpen: (conversationId: number) => void;
  onCreate: () => void;
  onRename: (conversationId: number, name: string) => void;
  onMove: (order: number[]) => void;
  onDelete: (conversationId: number, memory: BotCloseMemoryChoice | undefined) => void;
  onStartOver: (isBusy: boolean, memory: BotCloseMemoryChoice | undefined) => void;
  threads: BotThread[];
  onThread: (thread: BotThread) => void;
  keptThreads: number[];
  onThreadClose: (conversationId: number) => void;
  end?: ReactNode;
}

export function ChatTabs({
  instanceId, botId, botName, conversations, activeId, failure, isCompact,
  onOpen, onCreate, onRename, onMove, onDelete, onStartOver, threads, onThread, keptThreads, onThreadClose, end,
}: ChatTabsProps) {
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [menu, setMenu] = useState<{ id: number; x: number; y: number } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dropId, setDropId] = useState<number | null>(null);

  useEffect(() => {
    if (said === null) {
      return undefined;
    }

    const timer = setTimeout(() => setSaid(null), 1800);

    return () => clearTimeout(timer);
  }, [said]);

  const chatTabsSave = () => {
    const name = editing?.name.trim() ?? '';

    const isThread = conversations.some((conversation) => conversation.id === editing?.id && conversation.thread !== null);

    if (editing && name !== '' && isThread) {
      void rpc.bots.renameThread({
        instanceId,
        botId,
        conversationId: editing.id,
        name,
      }).catch(() => setSaid('Could not rename this thread.'));
    } else if (editing && name !== '') {
      onRename(editing.id, name);
    }

    setEditing(null);
  };

  const { tabs, hidden } = chatTabsSplit(conversations, activeId, keptThreads);

  return (
    <div className={styles.strip} data-compact={isCompact || undefined}>
      <div
        aria-label="Conversations"
        className={styles.tabs}
        role="tablist"
      >
        {tabs.map((conversation, index) => {
          const isShown = conversation.id === activeId;
          const isBranch = conversation.parentId !== null;
          const Icon = conversation.thread ? Users : (isBranch && GitBranch) || MessageSquare;
          const isMovable = conversation.thread === null && editing?.id !== conversation.id;
          const dropSide = dropId === conversation.id ? chatTabsDropSide(tabs, draggedId, index) : undefined;

          return (
            <span
              className={styles.tab}
              data-dragged={draggedId === conversation.id || undefined}
              data-drop={dropSide}
              data-shown={isShown || undefined}
              draggable={isMovable}
              key={conversation.id}
              onDragEnd={() => {
                setDraggedId(null);
                setDropId(null);
              }}
              onDragLeave={() => setDropId((shown) => (shown === conversation.id ? null : shown))}
              onDragOver={(event) => {
                if (draggedId === null || !isMovable) {
                  return;
                }

                event.preventDefault();
                setDropId(conversation.id);
              }}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                setDraggedId(conversation.id);
              }}
              onDrop={(event) => {
                event.preventDefault();

                if (draggedId !== null && draggedId !== conversation.id) {
                  onMove(chatTabsMoved(conversations, draggedId, conversation.id));
                }

                setDraggedId(null);
                setDropId(null);
              }}
            >
              {editing?.id === conversation.id ? (
                <span className={styles.name}>
                  <Icon size={13} />
                  <input
                    data-keeps-escape
                    aria-label="Conversation name"
                    className={styles.rename}
                    maxLength={80}
                    ref={chatTabsFocus}
                    size={Math.max(editing.name.length, 4)}
                    value={editing.name}
                    onBlur={chatTabsSave}
                    onChange={(event) => setEditing({ id: conversation.id, name: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        chatTabsSave();
                      } else if (event.key === 'Escape') {
                        event.stopPropagation();
                        setEditing(null);
                      }
                    }}
                  />
                </span>
              ) : (
                <button
                  aria-selected={isShown}
                  className={styles.name}
                  role="tab"
                  title={`${conversation.name}${conversation.thread ? ` · with ${conversation.thread.other.name}` : ''} · ${botName}/t-${conversation.id} · right-click for more`}
                  type="button"
                  onClick={() => onOpen(conversation.id)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setMenu({
                      id: conversation.id,
                      x: event.clientX,
                      y: event.clientY,
                    });
                  }}
                  onDoubleClick={() => setEditing({ id: conversation.id, name: conversation.name })}
                >
                  <Icon size={13} />
                  <span className={styles.label}>{conversation.name}</span>
                  {conversation.openTodos > 0 ? <span aria-label={`${conversation.openTodos} open todos`} className={styles.todos}>{conversation.openTodos}</span> : null}
                  {conversation.asking && !isShown ? <span aria-label="Asking you" className={styles.asking}>?</span> : null}
                  {conversation.busy && !conversation.asking && !isShown ? <span aria-label="Working" className={styles.busy} /> : null}
                </button>
              )}
              {conversation.thread ? (
                <button
                  data-safe
                  aria-label={`Close ${conversation.name}`}
                  className={styles.action}
                  type="button"
                  onClick={() => onThreadClose(conversation.id)}
                ><X size={12} /></button>
              ) : null}
              {menu?.id === conversation.id ? (
                <ChatTabsMenu
                  at={menu}
                  botId={botId}
                  botName={botName}
                  conversation={conversation}
                  instanceId={instanceId}
                  onClose={() => setMenu(null)}
                  onCopied={setSaid}
                  onRename={() => setEditing({ id: conversation.id, name: conversation.name })}
                  onThreadClose={onThreadClose}
                />
              ) : null}
              {editing?.id === conversation.id || conversation.thread ? null : (
                <ChatTabsAction
                  botId={botId}
                  botName={botName}
                  conversation={conversation}
                  instanceId={instanceId}
                  onDelete={onDelete}
                  onStartOver={onStartOver}
                />
              )}
            </span>
          );
        })}
      </div>
      <ChatTabsMore
        activeId={activeId}
        botId={botId}
        botName={botName}
        conversations={conversations.filter((conversation) => conversation.thread === null)}
        hiddenCount={hidden.length}
        instanceId={instanceId}
        threads={threads}
        onDelete={onDelete}
        onOpen={onOpen}
        onRename={onRename}
        onStartOver={onStartOver}
        onThread={onThread}
      />
      <Tooltip content="New conversation: the bot keeps its memory, the chat starts empty" side="bottom">
        <button
          aria-label="New conversation"
          className={styles.tool}
          type="button"
          onClick={onCreate}
        ><Plus size={14} /></button>
      </Tooltip>
      {said ?? failure ? <output className={styles.failure}>{said ?? failure}</output> : null}
      {end && !isCompact ? <span className={styles.end}>{end}</span> : null}
    </div>
  );
}
