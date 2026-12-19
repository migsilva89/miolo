import { TextShimmer } from '@miolo/ui';
import styles from './space-board.module.css';

const SPACE_BOARD_MARK_EDGE = 8;

interface SpaceBoardMarkProps {
  x: number;
  y: number;
  failure?: string;
}

export function SpaceBoardMark({ x, y, failure }: SpaceBoardMarkProps) {
  return failure ? (
    <div
      className={`${styles.mark} ${styles.failure}`}
      role="alert"
      style={{ left: Math.max(SPACE_BOARD_MARK_EDGE, x - 16), top: y + 16 }}
    >{failure}</div>
  ) : (
    <output
      className={styles.mark}
      style={{ left: Math.max(SPACE_BOARD_MARK_EDGE, x - 16), top: y + 16 }}
    >
      <TextShimmer>Working…</TextShimmer>
    </output>
  );
}
