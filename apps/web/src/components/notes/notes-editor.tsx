import { NOTE_IMAGE_MAX_BYTES, noteImageType } from '@miolo/contracts';
import { Image } from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Markdown } from '@tiptap/markdown';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { Heading, ListChecks } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './notes.module.css';
import { notesBase64, notesImageMissed, notesImageShrink } from './notes.utils';
import type { EditorView } from '@tiptap/pm/view';
import type { ReactNode } from 'react';

interface NotesEditorProps {
  noteId: string;
  body: string;
  stamp: string;
  isReadOnly: boolean;
  tools: ReactNode;
  controls: ReactNode;
  onChange: (body: string) => void;
}

export function NotesEditor({ noteId, body, stamp, isReadOnly, tools, controls, onChange }: NotesEditorProps) {
  const [notice, setNotice] = useState('');

  const notesImages = (view: EditorView, files: FileList | undefined, at: number | null): boolean => {
    const images = [...files ?? []].flatMap((file) => {
      const type = noteImageType.safeParse(file.type);

      return type.success ? [{ file, type: type.data }] : [];
    });

    if (images.length === 0) {
      return false;
    }

    void Promise.allSettled(images.map(async ({ file, type }) => {
      const fitted = await notesImageShrink(file, type);

      if (fitted.blob.size > NOTE_IMAGE_MAX_BYTES) {
        throw new RangeError(file.name);
      }

      return rpc.notes.image({
        noteId,
        type: fitted.type,
        data: await notesBase64(fitted.blob),
      });
    })).then((results) => {
      const saved = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));

      setNotice(notesImageMissed(results));

      if (view.isDestroyed || saved.length === 0) {
        return;
      }

      const nodes = saved.map(({ path }) => view.state.schema.nodes.image.create({ src: path }));
      const dropped = at === null ? null : view.state.doc.resolve(at);
      const spot = dropped && dropped.depth > 0 && dropped.parent.isTextblock ? dropped.after() : at;
      const { from, to } = spot === null ? view.state.selection : { from: spot, to: spot };

      view.dispatch(view.state.tr.replaceWith(from, to, nodes));
    });

    return true;
  };

  const editor = useEditor({
    extensions: [StarterKit, TaskList, TaskItem.configure({ nested: true }), Image, Markdown],
    content: body,
    contentType: 'markdown',
    editable: !isReadOnly,
    autofocus: body === '' ? 'start' : false,
    editorProps: {
      attributes: { class: styles.prose, 'aria-label': 'Note' },
      handlePaste: (view, event) => notesImages(view, event.clipboardData?.files, null),
      handleDrop: (view, event) => notesImages(view, event.dataTransfer?.files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? null),
    },
    onUpdate: ({ editor: changed }) => onChange(changed.getMarkdown()),
  });

  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      heading: current.isActive('heading'),
      checklist: current.isActive('taskList'),
    }),
  });

  useEffect(() => {
    editor.setEditable(!isReadOnly);
  }, [editor, isReadOnly]);

  return (
    <section className={styles.main}>
      <div className={styles.bar}>
        {isReadOnly ? null : (
          <>
            <button
              aria-label="Heading"
              aria-pressed={active.heading}
              className={styles.tool}
              type="button"
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            ><Heading size={16} /></button>
            <button
              aria-label="Checklist"
              aria-pressed={active.checklist}
              className={styles.tool}
              type="button"
              onClick={() => editor.chain().focus().toggleTaskList().run()}
            ><ListChecks size={16} /></button>
            <span className={styles.gap} />
          </>
        )}
        {tools}
        {controls}
      </div>
      <div className={styles.page}>
        <p className={styles.stamp}>{notice === '' ? stamp : `${stamp} · ${notice}`}</p>
        <EditorContent editor={editor} />
      </div>
    </section>
  );
}
