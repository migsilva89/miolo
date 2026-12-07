import { Dialog, DialogContent, Tooltip } from '@miolo/ui';
import { Search, SquarePen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useWindowSize } from '../../hooks/use-window-size';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogControls } from '../dialog/dialog-controls';
import frame from '../dialog/dialog-frame.module.css';
import { NotesEditor } from './notes-editor';
import { NotesList } from './notes-list';
import { NotesTools } from './notes-tools';
import { NOTES_NEW_HINT, NOTES_SAVE_MS, NOTES_SEARCH_MS } from './notes.constants';
import styles from './notes.module.css';
import { notesStamp } from './notes.utils';
import type * as ContractsTypes from '@miolo/contracts';
import type { CSSProperties } from 'react';

interface NotesWindowProps {
  onClose: () => void;
}

export function NotesWindow({ onClose }: NotesWindowProps) {
  const [list, setList] = useState<ContractsTypes.NoteSummary[]>([]);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState<ContractsTypes.Note | null>(null);
  const [pending, setPending] = useState<Pick<ContractsTypes.Note, 'id' | 'body'> | null>(null);
  const [isSure, setIsSure] = useState(false);
  const [now, setNow] = useState(0);
  const [saveState, setSaveState] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const { size, onGripDown } = useWindowSize('notes', true);
  // SAFETY: React passes custom properties (--space-w, --space-h) through style; CSSProperties only lacks their names.
  const sizeStyle = size ? { '--space-w': `${size.width}px`, '--space-h': `${size.height}px` } as CSSProperties : undefined;

  const controls = (
    <DialogControls
      isExpanded={isExpanded}
      onExpand={() => setIsExpanded((current) => !current)}
    />
  );

  const latest = useRef<Pick<ContractsTypes.Note, 'id' | 'body'> | null>(null);

  const reload = async (search = query) => {
    setList(await rpc.notes.list({ query: search }));
    setNow(Date.now());
  };

  const leave = async () => {
    const left = latest.current;

    latest.current = null;
    setPending(null);
    setIsSure(false);
    setSaveState('');

    if (left && left.body !== note?.body) {
      await rpc.notes.save(left);
    }

    if (note?.deletedAt === null && (left?.body ?? note.body).trim() === '') {
      await rpc.notes.remove({ noteId: note.id });
    }
  };

  const open = async (noteId: string) => {
    if (noteId === note?.id) {
      return;
    }

    await leave();
    setNote(await rpc.notes.get({ noteId }));
    await reload();
  };

  const create = async () => {
    await leave();
    setQuery('');
    setNote(await rpc.notes.save({ id: null, body: '' }));
    await reload('');
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void rpc.notes.list({ query }).then((found) => {
        setList(found);
        setNow(Date.now());
      });
    }, query === '' ? 0 : NOTES_SEARCH_MS);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    void rpc.notes.list({ query: '' }).then(async (found) => {
      const first = found.find((each) => each.deletedAt === null);

      if (first) {
        setNote(await rpc.notes.get({ noteId: first.id }));
      }
    });
  }, []);

  useEffect(() => {
    if (!pending) {
      return;
    }

    const timer = setTimeout(() => {
      void rpc.notes.save(pending).then(async (saved) => {
        setNote((current) => (current?.id === saved.id ? { ...saved, body: current.body } : current));
        setPending((current) => (current === pending ? null : current));
        setSaveState(latest.current === pending ? 'Saved' : '');
        await reload();
      }, () => {
        setSaveState(latest.current?.id === pending.id ? 'Not saved' : '');
      });
    }, NOTES_SAVE_MS);

    return () => clearTimeout(timer);
  }, [pending]);

  const change = (body: string) => {
    if (!note) {
      return;
    }

    latest.current = { id: note.id, body };
    setPending(latest.current);
    setSaveState('');
  };

  const pin = async () => {
    if (!note) {
      return;
    }

    await rpc.notes.pin({ noteId: note.id, isPinned: !note.isPinned });
    setNote({ ...note, isPinned: !note.isPinned });
    await reload();
  };

  const remove = async () => {
    if (!note) {
      return;
    }

    if (note.deletedAt !== null && !isSure) {
      setIsSure(true);

      return;
    }

    latest.current = null;
    setPending(null);
    setIsSure(false);
    await rpc.notes.remove({ noteId: note.id });
    setNote(null);
    await reload();
  };

  const restore = async () => {
    if (!note) {
      return;
    }

    await rpc.notes.restore({ noteId: note.id });
    setNote({ ...note, deletedAt: null });
    await reload();
  };

  const isDeleted = note !== null && note.deletedAt !== null;
  const count = list.filter((each) => each.deletedAt === null).length;

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          void leave().then(onClose);
        }
      }}
    >
      <DialogContent
        bare
        className={`${frame.frame} ${styles.window}`}
        data-expanded={isExpanded || undefined}
        overlayClassName={frame.backdrop}
        style={sizeStyle}
        title="Notes"
        onKeyDown={(event) => {
          if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'n') {
            return;
          }

          event.preventDefault();
          void create();
        }}
        onOpenAutoFocus={(event) => {
          const content = event.currentTarget;

          if (content instanceof HTMLElement) {
            event.preventDefault();
            content.focus();
          }
        }}
      >
        <aside className={styles.side}>
          <div className={styles.bar}>
            <span className={styles.gap} />
            <Tooltip content={NOTES_NEW_HINT} side="bottom">
              <button
                aria-label="New note"
                className={styles.tool}
                type="button"
                onClick={() => void create()}
              ><SquarePen size={16} /></button>
            </Tooltip>
          </div>
          <label className={styles.find}>
            <Search size={13} />
            <input
              aria-label="Search notes"
              placeholder="Search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <nav aria-label="Notes" className={styles.list}>
            <NotesList
              list={list}
              now={now}
              query={query}
              selectedId={note?.id ?? null}
              onOpen={(noteId) => void open(noteId)}
            />
          </nav>
          <p className={styles.count}>{count === 1 ? '1 note' : `${count} notes`}</p>
        </aside>
        {note ? (
          <NotesEditor
            body={note.body}
            controls={controls}
            isReadOnly={isDeleted}
            key={note.id}
            noteId={note.id}
            stamp={isDeleted ? 'In Recently Deleted. Restore it to change it.' : [notesStamp(note.updatedAt), saveState].filter(Boolean).join(' · ')}
            tools={(
              <NotesTools
                isSure={isSure}
                note={note}
                onPin={() => void pin()}
                onRemove={() => void remove()}
                onRestore={() => void restore()}
              />
            )}
            onChange={change}
          />
        ) : (
          <section className={styles.empty}>
            <div className={styles.emptyControls}>{controls}</div>
            <p>Write down anything. Nothing here goes to a model unless you ask a bot to read it.</p>
            <button
              className={styles.primary}
              type="button"
              onClick={() => void create()}
            ><SquarePen size={14} />New note</button>
          </section>
        )}
        {isExpanded ? null : (
          <span
            aria-hidden="true"
            className={frame.grip}
            onPointerDown={onGripDown}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
