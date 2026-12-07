import { ArrowUpRight } from 'lucide-react';
import { isValidElement } from 'react';
import styles from './glass-card.module.css';
import { ModuleIcon } from './module-icon';
import type { ReactElement } from 'react';

export interface GlassCardProps {
  title: string;
  reason: string;
  level: 'broken' | 'needs-you' | 'busy' | 'calm';
  icon?: ReactElement | string;
  off?: boolean;
  onOpen?: () => void;
}

export function GlassCard({ title, reason, level, icon, off = false, onOpen }: GlassCardProps) {
  const svg = !isValidElement(icon) && icon !== undefined && /^\s*<svg/u.test(icon) ? icon : null;

  return (
    <button
      className={styles.card}
      data-level={off ? undefined : level}
      data-off={off || undefined}
      type="button"
      onClick={onOpen}
    >
      <span className={styles.icon}>{svg ? <ModuleIcon icon={svg} name={title} /> : icon ?? Array.from(title)[0]?.toUpperCase()}</span>
      <span className={styles.text}>
        <span className={styles.title}>{title}</span>
        <span className={styles.reason}>{reason}</span>
      </span>
      <ArrowUpRight
        aria-hidden="true"
        className={styles.go}
        size={16}
        strokeWidth={1.6}
      />
    </button>
  );
}
