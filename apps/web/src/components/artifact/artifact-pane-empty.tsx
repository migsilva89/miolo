import { Plus, X } from 'lucide-react';
import styles from './artifact.module.css';
import type { ReactNode } from 'react';

interface ArtifactPaneEmptyProps {
  isBoards: boolean;
  onNew: () => void;
  onClose?: () => void;
  lead?: ReactNode;
  end?: ReactNode;
}

export function ArtifactPaneEmpty({ isBoards, onNew, onClose, lead = null, end = null }: ArtifactPaneEmptyProps) {
  return (
    <div className={styles.pane}>
      {lead || onClose || end ? (
        <div className={styles.head}>
          {lead}
          <span className={styles.grow} />
          {onClose ? (
            <button
              aria-label={isBoards ? 'Close whiteboards' : 'Close artifacts'}
              className={styles.tool}
              type="button"
              onClick={onClose}
            ><X size={15} /></button>
          ) : null}
          {end}
        </div>
      ) : null}
      {isBoards ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No whiteboards yet</p>
          <p className={styles.muted}>
            Start an empty board and draw on it, or ask a bot to draw one: “draw how this works”. The bots here see what you draw.
          </p>
          <button
            className={styles.button}
            type="button"
            onClick={onNew}
          ><Plus size={14} />New whiteboard</button>
        </div>
      ) : (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No artifacts yet</p>
          <p className={styles.muted}>
            Ask a bot of this space to show something: “chart my spending this month”, “compare these three options”. What it makes opens here and stays.
          </p>
        </div>
      )}
    </div>
  );
}
