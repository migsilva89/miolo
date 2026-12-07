import { ChevronRight } from 'lucide-react';
import styles from './panel-bot-page.module.css';
import type { LucideIcon } from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';

interface PanelBotRowProps extends ComponentPropsWithRef<'button'> {
  Icon: LucideIcon;
  label: string;
  value?: string;
  onOpen?: () => void;
}

export function PanelBotRow({ Icon, label, value, onOpen, ...trigger }: PanelBotRowProps) {
  return (
    <button
      className={styles.row}
      data-row={label}
      type="button"
      onClick={onOpen}
      {...trigger}
    >
      <Icon className={styles.chevron} size={15} />
      <span className={styles.rowText}><span className={styles.rowTitle}>{label}</span></span>
      {value ? <span className={styles.side}>{value}</span> : null}
      <ChevronRight className={styles.chevron} size={14} />
    </button>
  );
}
