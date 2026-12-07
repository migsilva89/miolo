import { Popover, PopoverContent, PopoverTrigger } from '@miolo/ui';
import { SmilePlus } from 'lucide-react';
import { useState } from 'react';
import styles from './chat.module.css';

const CHAT_REACTIONS = ['👍', '❤️', '😂'];

interface ChatReactionsProps {
  reactions: string[];
  onReact: (emoji: string, isPresent: boolean) => void;
}

export function ChatReactions({ reactions, onReact }: ChatReactionsProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {reactions.length > 0 ? (
        <div className={styles.reactionBadges}>
          {reactions.map((emoji) => (
            <button
              aria-pressed
              aria-label={`Remove ${emoji}`}
              className={styles.reactionBadge}
              key={emoji}
              type="button"
              onClick={() => onReact(emoji, false)}
            >{emoji}</button>
          ))}
        </div>
      ) : null}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          aria-label="Add a reaction"
          className={styles.reactionPick}
          title="Add a reaction"
          type="button"
        >
          <SmilePlus size={14} />
        </PopoverTrigger>
        <PopoverContent
          align="center"
          className={styles.reactionChoices}
          side="top"
        >
          {CHAT_REACTIONS.map((emoji) => (
            <button
              aria-pressed={reactions.includes(emoji)}
              className={styles.reactionChoice}
              key={emoji}
              type="button"
              onClick={() => {
                setIsOpen(false);
                onReact(emoji, !reactions.includes(emoji));
              }}
            >{emoji}</button>
          ))}
        </PopoverContent>
      </Popover>
    </>
  );
}
