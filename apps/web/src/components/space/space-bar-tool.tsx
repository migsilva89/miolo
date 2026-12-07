import { Tooltip } from '@miolo/ui';
import { X } from 'lucide-react';
import styles from './space-bar-tool.module.css';
import type { LucideIcon } from 'lucide-react';

interface SpaceBarToolProps {
  label: string;
  Icon: LucideIcon;
  isShown: boolean;
  isOpen: boolean;
  onClick: () => void;
  onClose?: () => void;
}

export function SpaceBarTool({ label, Icon, isShown, isOpen, onClick, onClose }: SpaceBarToolProps) {
  return (
    <span
      className={styles.tool}
      data-open={isOpen || undefined}
      data-shown={isShown || undefined}
    >
      <Tooltip content={isShown ? `Hide ${label}` : label} side="bottom">
        <button
          aria-label={label}
          aria-pressed={isShown}
          className={styles.pick}
          type="button"
          onClick={onClick}
        >
          <Icon size={15} />
          {isShown ? <span className={styles.name}>{label}</span> : null}
        </button>
      </Tooltip>
      {isOpen ? <span aria-hidden="true" className={styles.dot} /> : null}
      {isOpen && onClose ? (
        <button
          aria-label={`Close ${label}`}
          className={styles.close}
          type="button"
          onClick={onClose}
        ><X size={10} /></button>
      ) : null}
    </span>
  );
}
