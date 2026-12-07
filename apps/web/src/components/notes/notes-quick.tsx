import { NOTE_QUICK_EVENT } from '@miolo/contracts';
import { CornerDownLeft, StickyNote } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './notes-quick.module.css';
import { NOTES_QUICK_LINES } from './notes.constants';
import { notesQuickSend } from './notes.utils';

export function NotesQuick() {
  const [body, setBody] = useState('');
  const [isFailed, setIsFailed] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const shown = () => {
      setBody('');
      setIsFailed(false);
      field.current?.focus();
    };

    addEventListener(NOTE_QUICK_EVENT, shown);
    field.current?.focus();

    return () => removeEventListener(NOTE_QUICK_EVENT, shown);
  }, []);

  const close = () => notesQuickSend({ quickNote: { do: 'close' } });

  const save = async () => {
    const text = body.trim();

    if (text === '') {
      close();

      return;
    }

    try {
      await rpc.notes.save({ id: null, body: text });
      setBody('');
      close();
    } catch {
      setIsFailed(true);
    }
  };

  return (
    <div className={styles.quick}>
      <StickyNote
        className={styles.icon}
        size={18}
      />
      <textarea
        aria-label="Quick note"
        className={styles.field}
        placeholder={isFailed ? 'Not saved. Press Enter to try again' : 'Note something down'}
        ref={field}
        rows={Math.min(NOTES_QUICK_LINES, body.split('\n').length)}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setBody('');
            close();
          }

          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void save();
          }
        }}
      />
      <CornerDownLeft
        className={styles.icon}
        size={15}
      />
    </div>
  );
}
