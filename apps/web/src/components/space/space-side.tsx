import { useTerminalHeight } from '../../hooks/use-terminal-height';
import styles from './space-side.module.css';
import type { ReactNode } from 'react';

interface SpaceSideProps {
  pane: ReactNode;
  terminal: ReactNode;
  corner: ReactNode;
  isTerminalFull: boolean;
  isBleed: boolean;
}

export function SpaceSide({ pane, terminal, corner, isTerminalFull, isBleed }: SpaceSideProps) {
  const { share, onDividerDown } = useTerminalHeight();

  const top = (
    <div className={styles.topWrap}>
      {corner}
      <div
        className={styles.top}
        data-bleed={isBleed || undefined}
        data-corner={corner ? true : undefined}
      >{pane}</div>
    </div>
  );

  if (!terminal) {
    return top;
  }

  if (!pane || isTerminalFull) {
    return <div className={styles.full}>{terminal}</div>;
  }

  return (
    <div className={styles.column}>
      {top}
      <hr
        data-browser-mask
        aria-label="Resize the terminal"
        className={styles.divider}
        onPointerDown={onDividerDown}
      />
      <div className={styles.bottom} style={{ height: `${share * 100}%` }}>{terminal}</div>
    </div>
  );
}
