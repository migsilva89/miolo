import { Popover, PopoverContent, PopoverTrigger, Tooltip } from '@miolo/ui';
import { Check, Copy, GitBranch, Info, Pin, PinOff, Quote, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ChatSpeak } from './chat-speak';
import styles from './chat.module.css';
import type { BotMessage } from '@miolo/contracts';
import type { ReactNode } from 'react';

interface ChatActionsProps {
  message: BotMessage;
  text: string;
  lead?: ReactNode;
  isLatest?: boolean;
  voiceId?: string | null;
  onQuote?: (text: string) => void;
  onPin?: (isPinned: boolean) => void;
  onDelete?: () => void;
  onBranch?: () => void;
}

export function ChatActions({ message, text, lead = null, isLatest = false, voiceId, onQuote, onPin, onDelete, onBranch }: ChatActionsProps) {
  const [isCopied, setIsCopied] = useState(false);
  const usage = message.usage;

  const copy = async () => {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1500);
  };

  const quote = (event: React.MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.closest('[data-role]')?.parentElement;
    const selection = window.getSelection();
    const picked = selection && box?.contains(selection.anchorNode) ? selection.toString().trim() : '';

    onQuote?.(picked || text);
  };

  return (
    <div
      className={styles.actions}
      data-latest={isLatest || undefined}
      data-role={message.role}
    >
      {lead}
      <Tooltip content={isCopied ? 'Copied' : 'Copy'} side="top">
        <button
          aria-label="Copy"
          className={styles.action}
          type="button"
          onClick={() => void copy()}
        >{isCopied ? <Check size={13} /> : <Copy size={13} />}</button>
      </Tooltip>
      {voiceId === undefined ? null : (
        <ChatSpeak
          id={message.id}
          text={text}
          voiceId={voiceId}
        />
      )}
      {onQuote ? (
        <Tooltip content="Quote in your reply (select text to quote part of it)" side="top">
          <button
            aria-label="Quote"
            className={styles.action}
            type="button"
            onClick={quote}
            onMouseDown={(event) => event.preventDefault()}
          ><Quote size={13} /></button>
        </Tooltip>
      ) : null}
      {onPin ? (
        <Tooltip content={message.pinned ? 'Unpin' : 'Pin'} side="top">
          <button
            aria-label={message.pinned ? 'Unpin' : 'Pin'}
            aria-pressed={message.pinned}
            className={styles.action}
            data-pinned={message.pinned || undefined}
            type="button"
            onClick={() => onPin(!message.pinned)}
          >{message.pinned ? <PinOff size={13} /> : <Pin size={13} />}</button>
        </Tooltip>
      ) : null}
      {onBranch ? (
        <Tooltip content="New thread from here: a new conversation with the messages up to this one" side="top">
          <button
            aria-label="New thread from here"
            className={styles.action}
            type="button"
            onClick={onBranch}
          ><GitBranch size={13} /></button>
        </Tooltip>
      ) : null}
      {onDelete ? (
        <Tooltip content="Delete" side="top">
          <button
            aria-label="Delete"
            className={styles.action}
            type="button"
            onClick={onDelete}
          ><Trash2 size={13} /></button>
        </Tooltip>
      ) : null}
      <Popover>
        <PopoverTrigger
          aria-label="Info"
          className={styles.action}
          type="button"
        ><Info size={13} /></PopoverTrigger>
        <PopoverContent
          align="start"
          className={styles.info}
          side="top"
        >
          <span>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(message.at)}</span>
          {usage ? <span>{usage.model}</span> : null}
          {usage ? <span>{usage.tokens.toLocaleString('en-GB')} tokens · ${usage.cost.toFixed(4)}</span> : null}
        </PopoverContent>
      </Popover>
    </div>
  );
}
