import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-choices.module.css';

const PANEL_CHOICES_SEARCH_FROM = 8;

interface PanelChoicesProps {
  instanceId: string;
  field: string;
  title: string;
  description: string | undefined;
  unticked: string[];
  onChange: (unticked: string[]) => void;
}

export function PanelChoices({ instanceId, field, title, description, unticked, onChange }: PanelChoicesProps) {
  const [choices, setChoices] = useState<{ value: string; label: string }[] | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    void rpc.settings.choices({ instanceId, key: field }).then(setChoices, () => setChoices([]));
  }, [instanceId, field]);

  const shown = (choices ?? []).filter((choice) => choice.label.toLowerCase().includes(search.trim().toLowerCase()));
  const ticked = (choices ?? []).filter((choice) => !unticked.includes(choice.value)).length;
  const shownValues = shown.map((choice) => choice.value);

  return (
    <div className={styles.root}>
      <div className={styles.head}>
        <span className={styles.title}>{title}</span>
        {choices ? <span className={styles.count}>{ticked} of {choices.length}</span> : null}
        {choices && choices.length > 1 ? (
          <span className={styles.actions}>
            <button
              className={styles.action}
              type="button"
              onClick={() => onChange(unticked.filter((value) => !shownValues.includes(value)))}
            >
              All
            </button>
            <button
              className={styles.action}
              type="button"
              onClick={() => onChange([...new Set([...unticked, ...shownValues])])}
            >
              None
            </button>
          </span>
        ) : null}
      </div>
      {description ? <span className={styles.note}>{description}</span> : null}
      {choices && choices.length >= PANEL_CHOICES_SEARCH_FROM ? (
        <input
          aria-label={`Search ${title}`}
          className={styles.search}
          placeholder="Search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      ) : null}
      <div className={styles.list}>
        {choices === null ? <p className={styles.empty}>Loading…</p> : null}
        {choices?.length === 0 ? <p className={styles.empty}>Nothing to choose from yet.</p> : null}
        {shown.map((choice) => {
          const isTicked = !unticked.includes(choice.value);

          return (
            <label
              className={styles.item}
              data-off={isTicked ? undefined : true}
              key={choice.value}
            >
              <input
                checked={isTicked}
                type="checkbox"
                onChange={(event) => onChange(event.target.checked ? unticked.filter((value) => value !== choice.value) : [...unticked, choice.value])}
              />
              <span>{choice.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
