import { Button } from '@miolo/ui';
import styles from './chat-tabs.module.css';
import type { BotConversation } from '@miolo/contracts';

interface ChatTabsConfirmProps {
  conversation: BotConversation;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ChatTabsConfirm({ conversation, onCancel, onConfirm }: ChatTabsConfirmProps) {
  const working = conversation.busy ? ' It is working and will be stopped.' : '';

  return (
    <div className={styles.confirm}>
      <p className={styles.confirmText}>
        {conversation.isRoot
          ? (
            <>
              Start <b>{conversation.name}</b> over?{working} The bot stops seeing this chat and starts from nothing; the old messages stay above a
              line to read. It keeps its memory, routines and todos.
            </>
          )
          : (
            <>
              Close <b>{conversation.name}</b>?{working} Its open todos move to Main, the bot saves what it learned here first, and it can still
              find this chat when you ask. It leaves the tab bar.
            </>
          )}
      </p>
      <div className={styles.confirmActions}>
        <Button
          size="sm"
          variant="ghost"
          onClick={onCancel}
        >Cancel</Button>
        <Button
          size="sm"
          variant={conversation.isRoot ? 'primary' : 'danger'}
          onClick={onConfirm}
        >{conversation.isRoot ? 'Start over' : 'Close'}</Button>
      </div>
    </div>
  );
}
