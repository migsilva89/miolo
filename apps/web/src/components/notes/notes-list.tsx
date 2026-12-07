import styles from './notes.module.css';
import { notesRowTime, notesSections } from './notes.utils';
import type * as ContractsTypes from '@miolo/contracts';

interface NotesListProps {
  list: ContractsTypes.NoteSummary[];
  selectedId: string | null;
  query: string;
  now: number;
  onOpen: (noteId: string) => void;
}

export function NotesList({ list, selectedId, query, now, onOpen }: NotesListProps) {
  if (list.length === 0) {
    return <p className={styles.none}>{query ? 'No notes match.' : 'No notes yet.'}</p>;
  }

  return notesSections(list, now).map((section) => (
    <div className={styles.section} key={section.label}>
      <h3 className={styles.sectionTitle}>{section.label}</h3>
      {section.notes.map((each) => (
        <button
          aria-current={each.id === selectedId || undefined}
          className={styles.row}
          key={each.id}
          type="button"
          onClick={() => onOpen(each.id)}
        >
          <strong>{each.title}</strong>
          <span>
            <em>{notesRowTime(each.updatedAt, now)}</em>
            {each.addedBy ? `Added by ${each.addedBy} · ` : ''}
            {each.excerpt || 'No additional text'}
          </span>
        </button>
      ))}
    </div>
  ));
}
