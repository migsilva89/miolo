import { Layers } from 'lucide-react';
import { useState } from 'react';
import styles from './brain-legend.module.css';
import type { BrainGroup } from '../../types/brain.types';

interface BrainLegendProps {
  groups: BrainGroup[];
  hidden: Set<string>;
  onToggle: (name: string) => void;
}

export function BrainLegend({ groups, hidden, onToggle }: BrainLegendProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (groups.length < 2) {
    return null;
  }

  return (
    <div className={styles.legend} data-open={isOpen || undefined}>
      <button
        aria-expanded={isOpen}
        className={styles.toggle}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Layers size={14} />
        Groups{hidden.size > 0 ? ` · ${hidden.size} hidden` : ''}
      </button>
      {isOpen ? (
        <ul className={styles.list}>
          {groups.map((group) => (
            <li key={group.name}>
              <button
                aria-pressed={!hidden.has(group.name)}
                className={styles.group}
                type="button"
                onClick={() => onToggle(group.name)}
              >
                <i
                  aria-hidden="true"
                  className={styles.dot}
                  ref={(node) => node?.style.setProperty('--group', group.colour)}
                />
                <span className={styles.name}>{group.name}</span>
                <span className={styles.count}>{group.count}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
