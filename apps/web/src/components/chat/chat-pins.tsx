import { ChevronDown, Pin } from 'lucide-react';
import { useState } from 'react';
import styles from './chat-pins.module.css';
import type { BotMessage } from '@miolo/contracts';

interface ChatPinsProps {
  messages: BotMessage[];
  botName: string;
  isCompact: boolean;
  onJump: (entryId: number) => void;
}

export function ChatPins({ messages, botName, isCompact, onJump }: ChatPinsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const pinned = messages.filter((message) => message.pinned);

  if (isCompact || pinned.length === 0) {
    return null;
  }

  return (
    <div className={styles.pins}>
      <button
        aria-expanded={isOpen}
        className={styles.head}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Pin size={12} />
        {`Pinned (${pinned.length})`}
        <ChevronDown
          className={styles.chevron}
          data-open={isOpen || undefined}
          size={13}
        />
      </button>
      {isOpen ? (
        <ul className={styles.list}>
          {pinned.map((message) => (
            <li key={message.id}>
              <button
                className={styles.item}
                type="button"
                onClick={() => onJump(message.entryId)}
              >
                <span className={styles.who}>{message.role === 'user' ? 'You' : botName}: </span>
                {message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join(' ').slice(0, 160)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
