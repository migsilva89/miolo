import styles from './artifact.module.css';
import type { ReactNode } from 'react';

interface ArtifactChartProps {
  title?: string;
  value?: string;
  change?: string;
  caption?: string;
  children: ReactNode;
}

export function ArtifactChart({ title, value, change, caption, children }: ArtifactChartProps) {
  return (
    <section className={styles.card}>
      {title || value ? (
        <header className={styles.chartHead}>
          {title ? <span className={styles.label}>{title}</span> : null}
          {value ? (
            <span className={styles.value}>
              {value}
              {change ? <span className={styles.change} data-trend={change.startsWith('-') ? 'down' : 'up'}>{change}</span> : null}
            </span>
          ) : null}
        </header>
      ) : null}
      {children}
      {caption ? <p className={styles.muted}>{caption}</p> : null}
    </section>
  );
}
