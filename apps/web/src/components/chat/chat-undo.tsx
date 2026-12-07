import styles from './chat.module.css';
import type { useChatDelete } from '../../hooks/use-chat-delete';

interface ChatUndoProps {
  removal: ReturnType<typeof useChatDelete>;
}

export function ChatUndo({ removal }: ChatUndoProps) {
  if (removal.failure) {
    return <p className={styles.undo}>{removal.failure}</p>;
  }

  if (removal.pending === null) {
    return null;
  }

  return (
    <p className={styles.undo}>
      Message deleted. The bot will no longer see it; a summary made earlier may still mention it.
      <button
        className={styles.undoButton}
        type="button"
        onClick={removal.undo}
      >Undo</button>
    </p>
  );
}
