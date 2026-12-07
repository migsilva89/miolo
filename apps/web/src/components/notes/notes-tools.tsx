import { Tooltip } from '@miolo/ui';
import { ArchiveRestore, Pin, PinOff, Trash2 } from 'lucide-react';
import styles from './notes.module.css';
import type * as ContractsTypes from '@miolo/contracts';

interface NotesToolsProps {
  note: ContractsTypes.Note;
  isSure: boolean;
  onPin: () => void;
  onRemove: () => void;
  onRestore: () => void;
}

export function NotesTools({ note, isSure, onPin, onRemove, onRestore }: NotesToolsProps) {
  if (note.deletedAt !== null) {
    return (
      <>
        <button
          className={styles.text}
          type="button"
          onClick={onRestore}
        ><ArchiveRestore size={14} />Restore</button>
        <button
          className={`${styles.text} ${styles.danger}`}
          type="button"
          onClick={onRemove}
        ><Trash2 size={14} />{isSure ? 'Delete for good?' : 'Delete now'}</button>
      </>
    );
  }

  const pinLabel = note.isPinned ? 'Unpin' : 'Pin';

  return (
    <>
      <Tooltip content={pinLabel} side="bottom">
        <button
          aria-label={pinLabel}
          className={styles.tool}
          type="button"
          onClick={onPin}
        >{note.isPinned ? <PinOff size={16} /> : <Pin size={16} />}</button>
      </Tooltip>
      <Tooltip content="Delete" side="bottom">
        <button
          aria-label="Delete"
          className={styles.tool}
          type="button"
          onClick={onRemove}
        ><Trash2 size={16} /></button>
      </Tooltip>
    </>
  );
}
