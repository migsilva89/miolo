import styles from './home-bubble.module.css';
import type { HomeBotBubble } from '../../types/home.types';
import type { CSSProperties } from 'react';

interface HomeBubbleProps {
  names: string[];
  colour: string | undefined;
  bubble: HomeBotBubble | undefined;
}

export function HomeBubble({ names, colour, bubble }: HomeBubbleProps) {
  if (!bubble) {
    return null;
  }

  const who = new Intl.ListFormat('en', { type: 'conjunction' }).format(names);

  return (
    <span
      data-home-above
      className={styles.bubble}
      data-kind={bubble.kind}
      // SAFETY: React passes the custom property --bubble through style; CSSProperties only lacks its name.
      style={{ '--bubble': colour } as CSSProperties}
    >
      <i aria-hidden className={styles.dot} />
      <b className={styles.name}>{who}</b>
      <span className={styles.text}>{bubble.kind === 'ask' ? `need${names.length > 1 ? '' : 's'} you` : bubble.text}</span>
    </span>
  );
}
