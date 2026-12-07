import { Children, useState } from 'react';
import styles from './artifact.module.css';
import type { ReactNode } from 'react';

interface ArtifactTabsProps {
  tabs: string[];
  children: ReactNode;
}

export function ArtifactTabs({ tabs, children }: ArtifactTabsProps) {
  const [shown, setShown] = useState(0);
  const panels = Children.toArray(children);

  return (
    <div className={styles.stack} data-gap="md">
      <div className={styles.tabs} role="tablist">
        {tabs.map((tab, index) => (
          <button
            aria-selected={shown === index}
            className={styles.tab}
            key={tab}
            role="tab"
            type="button"
            onClick={() => setShown(index)}
          >{tab}</button>
        ))}
      </div>
      {panels[shown] ?? null}
    </div>
  );
}
