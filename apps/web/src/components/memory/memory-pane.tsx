import { useState } from 'react';
import { useMemories } from '../../hooks/use-memories';
import { MemoryRow } from './memory-row';
import { MemorySkills } from './memory-skills';
import styles from './memory.module.css';
import type { MemoryItem } from '@miolo/contracts';

interface MemoryPaneProps {
  instanceId: string;
  botId: string | null;
  name: string;
}

export function MemoryPane({ instanceId, botId, name }: MemoryPaneProps) {
  const { list, save, giveBack, remove } = useMemories(instanceId, botId);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const [removed, setRemoved] = useState<MemoryItem[]>([]);
  const [isClearing, setIsClearing] = useState(false);
  const memories = (list?.memories ?? []).filter((memory) => memory.text.toLowerCase().includes(query.trim().toLowerCase()));

  const groups = [
    {
      title: 'Pinned',
      note: 'In every chat',
      items: memories.filter((memory) => memory.always),
    },
    {
      title: 'Looked up when needed',
      note: 'Found when the bot needs them',
      items: memories.filter((memory) => !memory.always),
    },
  ];

  const drop = (items: MemoryItem[]) => {
    setRemoved(items);
    void remove(items.map((memory) => memory.id));
  };

  return (
    <section aria-label="Memories" className={styles.root}>
      <div className={styles.head}>
        <input
          aria-label="Find a memory"
          className={styles.search}
          placeholder="Find a memory"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button
          className={styles.primary}
          type="button"
          onClick={() => setDraft('')}
        >Add memory</button>
      </div>
      {draft === null ? null : (
        <div className={styles.new}>
          <textarea
            aria-label="Memory to add"
            className={styles.field}
            maxLength={500}
            placeholder={botId ? 'A lasting fact, such as "I prefer short answers."' : 'A fact every bot of this space should know'}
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
                void save(draft.trim(), null, botId === null);
                setDraft(null);
              }}
            >Save</button>
          </div>
        </div>
      )}
      {removed.length > 0 ? (
        <p className={styles.undo}>
          {removed.length === 1 ? 'Removed.' : `${removed.length} removed.`}
          <button
            className={styles.button}
            type="button"
            onClick={() => {
              removed.forEach((memory) => void save(memory.text, null, memory.always));
              setRemoved([]);
            }}
          >Undo</button>
        </p>
      ) : null}
      {list && list.memories.length === 0 ? (
        <p className={styles.empty}>{botId ? `${name} remembers nothing yet. It learns as you talk, or you can add a memory.` : `No memories for ${name} yet. Bots of this space save facts here for each other.`}</p>
      ) : null}
      {groups.filter((group) => group.items.length > 0).map((group) => (
        <div className={styles.group} key={group.title}>
          <h3 className={styles.title}>{group.title}<span>{group.note}</span></h3>
          <ul className={styles.rows}>
            {group.items.map((memory) => (
              <MemoryRow
                key={memory.id}
                memory={memory}
                onGiveBack={() => void giveBack(memory)}
                onRemove={() => drop([memory])}
                onSave={(text, always) => void save(text, memory.id, always)}
              />
            ))}
          </ul>
        </div>
      ))}
      {list && list.memories.length > 0 ? (
        <p className={styles.foot}>
          {`${list.memories.length} of ${list.limit}`}
          <button
            className={styles.danger}
            type="button"
            onClick={() => {
              if (isClearing) {
                drop(list.memories);
                setIsClearing(false);
              } else {
                setIsClearing(true);
              }
            }}
          >{isClearing ? 'Delete every memory? Click again' : 'Clear all'}</button>
        </p>
      ) : null}
      {botId ? <MemorySkills botId={botId} instanceId={instanceId} /> : null}
    </section>
  );
}
