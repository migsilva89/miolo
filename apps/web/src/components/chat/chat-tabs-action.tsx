import { Popover, PopoverContent, PopoverTrigger } from '@miolo/ui';
import { RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { ChatTabsConfirm } from './chat-tabs-confirm';
import styles from './chat-tabs.module.css';
import type { BotCloseMemoryChoice, BotConversation } from '@miolo/contracts';

interface ChatTabsActionProps {
  instanceId: string;
  botId: string;
  botName: string;
  conversation: BotConversation;
  onDelete: (conversationId: number, memory: BotCloseMemoryChoice | undefined) => void;
  onStartOver: (isBusy: boolean, memory: BotCloseMemoryChoice | undefined) => void;
}

export function ChatTabsAction({ instanceId, botId, botName, conversation, onDelete, onStartOver }: ChatTabsActionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const label = conversation.isRoot ? `Start ${conversation.name} over` : `Close ${conversation.name}`;

  return (
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <PopoverTrigger asChild>
        <button
          aria-label={label}
          className={styles.action}
          data-safe={conversation.isRoot || undefined}
          title={label}
          type="button"
        >{conversation.isRoot ? <RotateCcw size={12} /> : <X size={13} />}</button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={label}
        className={styles.confirmMenu}
        side="bottom"
        sticky="always"
      >
        <ChatTabsConfirm
          botId={botId}
          botName={botName}
          conversation={conversation}
          instanceId={instanceId}
          onCancel={() => setIsOpen(false)}
          onConfirm={(memory) => {
            setIsOpen(false);

            if (conversation.isRoot) {
              onStartOver(conversation.busy, memory);
            } else {
              onDelete(conversation.id, memory);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
