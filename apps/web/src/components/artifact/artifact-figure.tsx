import styles from './artifact.module.css';
import type { ReactNode } from 'react';

interface ArtifactFigureProps {
  label: string;
  value: ReactNode;
  change: string | undefined;
  sentiment: 'good' | 'bad' | 'neutral';
  footer: string | undefined;
  tone: string | undefined;
  icon: string | undefined;
}

export function ArtifactFigure({ label, value, change, sentiment, footer, tone, icon }: ArtifactFigureProps) {
  return (
    <div
      className={styles.card}
      data-tone={tone}
    >
      <span className={styles.label}>
        {icon ? <span className={styles.tile}>{icon}</span> : null}
        {label}
      </span>
      <span className={styles.value}>
        {value}
        {change ? <span className={styles.change} data-sentiment={sentiment}>{change}</span> : null}
      </span>
      {footer ? <span className={styles.muted}>{footer}</span> : null}
    </div>
  );
}
