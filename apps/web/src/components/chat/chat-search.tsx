import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import styles from './chat-search.module.css';
import type { useChatSearch } from '../../hooks/use-chat-search';

interface ChatSearchProps {
  search: ReturnType<typeof useChatSearch>;
}

export function ChatSearch({ search }: ChatSearchProps) {
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    field.current?.focus();
  }, []);

  const hasMatches = search.count > 0;

  return (
    <search className={styles.bar}>
      <input
        data-keeps-escape
        aria-label="Search this chat"
        className={styles.field}
        placeholder="Search this chat"
        ref={field}
        value={search.query}
        onChange={(event) => search.search(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            search.close();
          } else if (event.key === 'Enter') {
            event.preventDefault();
            search.move(event.shiftKey ? -1 : 1);
          }
        }}
      />
      <span className={styles.count}>{search.query.trim() ? `${search.position} of ${search.count}` : ''}</span>
      <button
        aria-label="Previous match"
        className={styles.icon}
        disabled={!hasMatches}
        type="button"
        onClick={() => search.move(1)}
      ><ChevronUp size={14} /></button>
      <button
        aria-label="Next match"
        className={styles.icon}
        disabled={!hasMatches}
        type="button"
        onClick={() => search.move(-1)}
      ><ChevronDown size={14} /></button>
      <button
        aria-label="Close search"
        className={styles.icon}
        type="button"
        onClick={search.close}
      ><X size={14} /></button>
    </search>
  );
}
