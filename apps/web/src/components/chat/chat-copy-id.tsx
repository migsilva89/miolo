import { Tooltip } from '@miolo/ui';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import styles from './chat-copy-id.module.css';

interface ChatCopyIdProps {
  text: string;
  className?: string;
}

export function ChatCopyId({ text, className }: ChatCopyIdProps) {
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    if (said === null) {
      return undefined;
    }

    const timer = setTimeout(() => setSaid(null), 1800);

    return () => clearTimeout(timer);
  }, [said]);

  return (
    <span className={styles.copy}>
      <Tooltip content={`Copy ${text}`} side="bottom">
        <button
          data-safe
          aria-label={`Copy thread id ${text}`}
          className={className ?? styles.button}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            void navigator.clipboard.writeText(text).then(
              () => setSaid('Copied'),
              () => setSaid('Could not copy: select the id and copy it'),
            );
          }}
        >{said === 'Copied' ? <Check size={13} /> : <Copy size={13} />}</button>
      </Tooltip>
      {said === null ? null : <output className={styles.said}>{said}</output>}
    </span>
  );
}
