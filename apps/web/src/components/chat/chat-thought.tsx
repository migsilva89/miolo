import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import styles from './chat-thought.module.css';

interface ChatThoughtProps {
  text: string;
}

export function ChatThought({ text }: ChatThoughtProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={styles.thought}>
      <button
        aria-expanded={isOpen}
        className={styles.head}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
      >
        <ChevronRight
          className={styles.chevron}
          data-open={isOpen || undefined}
          size={14}
        />
        Thought
      </button>
      {isOpen ? <p className={styles.text}>{text}</p> : null}
    </div>
  );
}
