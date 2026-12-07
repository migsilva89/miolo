import { Popover, PopoverContent, PopoverTrigger } from '@miolo/ui';
import { RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { ChatTabsConfirm } from './chat-tabs-confirm';
import styles from './chat-tabs.module.css';
import type { BotConversation } from '@miolo/contracts';

interface ChatTabsActionProps {
  conversation: BotConversation;
  onDelete: (conversationId: number) => void;
  onStartOver: (isBusy: boolean) => void;
}

export function ChatTabsAction({ conversation, onDelete, onStartOver }: ChatTabsActionProps) {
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
      >
        <ChatTabsConfirm
          conversation={conversation}
          onCancel={() => setIsOpen(false)}
          onConfirm={() => {
            setIsOpen(false);

            if (conversation.isRoot) {
              onStartOver(conversation.busy);
            } else {
              onDelete(conversation.id);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
