import { Tooltip } from '@miolo/ui';
import { Pencil, Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import styles from './memory.module.css';
import type { MemoryItem } from '@miolo/contracts';

interface MemoryRowProps {
  memory: MemoryItem;
  onSave: (text: string, always: boolean | null) => void;
  onGiveBack: () => void;
  onRemove: () => void;
}

export function MemoryRow({ memory, onSave, onGiveBack, onRemove }: MemoryRowProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [label, ...rest] = memory.text.split(/:\s(.*)/su);
  const hasLabel = rest.length > 0 && label.length <= 40;

  if (draft !== null) {
    return (
      <li className={styles.row}>
        <textarea
          aria-label="Memory text"
          className={styles.field}
          maxLength={500}
          rows={3}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className={styles.actions}>
          <button
            className={styles.button}
            type="button"
            onClick={() => setDraft(null)}
          >Cancel</button>
          <button
            className={styles.primary}
            disabled={!draft.trim()}
            type="button"
            onClick={() => {
              onSave(draft.trim(), null);
              setDraft(null);
            }}
          >Save</button>
        </div>
      </li>
    );
  }

  return (
    <li className={styles.row}>
      <div className={styles.body}>
        {hasLabel ? <strong className={styles.label}>{label}</strong> : null}
        <span className={styles.text}>{hasLabel ? rest.join('') : memory.text}</span>
        <span className={styles.marks}>
          <span className={styles.mark}>{memory.origin === 'manual' ? 'Added by you' : 'Learned'}</span>
          {memory.isOwners && memory.origin === 'learned' ? <span className={styles.mark}>Kept by you</span> : null}
        </span>
      </div>
      <div className={styles.actions}>
        <label className={styles.switch}>
          <input
            aria-label="Pin to every chat"
            checked={memory.always}
            type="checkbox"
            onChange={(event) => onSave(memory.text, event.target.checked)}
          />
          Pin
        </label>
        {memory.isOwners ? (
          <Tooltip content="Bot chooses again" side="top">
            <button
              aria-label="Bot chooses"
              className={styles.icon}
              type="button"
              onClick={onGiveBack}
            ><Undo2 size={14} /></button>
          </Tooltip>
        ) : null}
        <Tooltip content="Edit" side="top">
          <button
            aria-label="Edit"
            className={styles.icon}
            type="button"
            onClick={() => setDraft(memory.text)}
          ><Pencil size={14} /></button>
        </Tooltip>
        <Tooltip content="Delete" side="top">
          <button
            aria-label="Delete"
            className={styles.icon}
            type="button"
            onClick={onRemove}
          ><Trash2 size={14} /></button>
        </Tooltip>
      </div>
    </li>
  );
}
