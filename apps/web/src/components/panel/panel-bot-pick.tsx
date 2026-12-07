import { SegmentedControl } from '@miolo/ui';
import { useState } from 'react';
import styles from './panel-bot-page.module.css';
import type { PanelBotPickItem } from '../../types/panel.types';

const PANEL_BOT_PICK_FINDER_FROM = 7;

interface PanelBotPickProps {
  title: string;
  hint: string;
  empty: string;
  items: PanelBotPickItem[];
  on: Set<string>;
  onToggle: (id: string) => void;
}

export function PanelBotPick({ title, hint, empty, items, on, onToggle }: PanelBotPickProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const hasFinder = items.length >= PANEL_BOT_PICK_FINDER_FROM;
  const words = query.trim().toLowerCase();

  const shown = items.filter((item) => {
    if (filter !== 'all' && on.has(item.id) !== (filter === 'on')) {
      return false;
    }

    return words.length === 0 || `${item.title} ${item.note}`.toLowerCase().includes(words);
  });

  return (
    <>
      <p className={styles.hint}>{hint}</p>
      {hasFinder ? (
        <div className={styles.finder}>
          <input
            aria-label={`Search ${title.toLowerCase()}`}
            className={`${styles.input} ${styles.search}`}
            placeholder={`Search ${title.toLowerCase()}`}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <SegmentedControl
            className={styles.segmented}
            label="Show"
            options={[{ value: 'all', label: 'All' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
            value={filter}
            onValueChange={setFilter}
          />
        </div>
      ) : null}
      <div className={styles.panel}>
        {shown.map((item) => (
          <label className={styles.row} key={item.id}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>{item.title}</span>
              {item.note ? <span className={styles.rowNote}>{item.note}</span> : null}
            </span>
            {item.extra}
            <input
              aria-checked={on.has(item.id)}
              aria-label={item.title}
              checked={on.has(item.id)}
              className={styles.switch}
              role="switch"
              type="checkbox"
              onChange={() => onToggle(item.id)}
            />
          </label>
        ))}
        {shown.length === 0 ? <p className={styles.empty}>{items.length === 0 ? empty : 'Nothing matches.'}</p> : null}
      </div>
    </>
  );
}
