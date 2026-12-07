import { NOTE_QUICK_SHORTCUT, noteQuickChange } from '@miolo/contracts';
import { Input } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import { notesQuickSend } from '../notes/notes.utils';
import type { NoteQuickChange, NoteQuickSettings } from '@miolo/contracts';

interface SettingsNotesProps {
  quickNote: NoteQuickSettings;
  onChanged: () => Promise<void>;
}

export function SettingsNotes({ quickNote, onChanged }: SettingsNotesProps) {
  const [draft, setDraft] = useState(quickNote);
  const [shortcut, setShortcut] = useState(quickNote.shortcut ?? '');
  const [shortcutError, setShortcutError] = useState<string | undefined>(undefined);
  const fallback = document.documentElement.dataset.platform === 'mac' ? NOTE_QUICK_SHORTCUT.mac : NOTE_QUICK_SHORTCUT.other;

  const change = (patch: NoteQuickChange) => {
    const next = { ...draft, ...patch };

    setDraft(next);
    notesQuickSend({ quickNote: { do: 'settings', settings: next } });
    void rpc.system.quickNote(patch).then(onChanged, () => undefined);
  };

  const changeShortcut = () => {
    const parsed = noteQuickChange.shape.shortcut.unwrap().safeParse(shortcut.trim() || null);

    setShortcutError(parsed.success ? undefined : parsed.error.issues[0]?.message);

    if (parsed.success) {
      change({ shortcut: parsed.data });
    }
  };

  return (
    <div className={styles.rows}>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Quick note
          <span>A shortcut opens a small bar above any app: type, then Enter saves it to Notes. Works while Miolo is open, even with its window closed.</span>
        </span>
        <input
          aria-checked={draft.on}
          aria-label="Quick note"
          checked={draft.on}
          className={styles.toggle}
          role="switch"
          type="checkbox"
          onChange={(event) => change({ on: event.target.checked })}
        />
      </div>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Shortcut
          <span>{`Opens the quick note from anywhere. Empty: ${fallback}.`}</span>
        </span>
        <Input
          disabled={!draft.on}
          error={shortcutError}
          label="Shortcut"
          placeholder={fallback}
          value={shortcut}
          onBlur={changeShortcut}
          onChange={(event) => setShortcut(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur();
            }
          }}
        />
      </div>
    </div>
  );
}
