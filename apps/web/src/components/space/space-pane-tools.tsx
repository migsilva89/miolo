import { Tooltip } from '@miolo/ui';
import { X } from 'lucide-react';
import { SpaceMaximize } from './space-maximize';
import styles from './space-pane-tools.module.css';

interface SpacePaneToolsProps {
  name: string;
  isCorner: boolean;
  maximize: { isMaximized: boolean; onToggle: () => void } | null;
  onClose: (() => void) | null;
}

export function SpacePaneTools({ name, isCorner, maximize, onClose }: SpacePaneToolsProps) {
  return (
    <span className={styles.tools} data-corner={isCorner || undefined}>
      {maximize ? (
        <SpaceMaximize
          isMaximized={maximize.isMaximized}
          onToggle={maximize.onToggle}
        />
      ) : null}
      {onClose ? (
        <Tooltip content={`Close ${name}`} side="bottom">
          <button
            aria-label={`Close ${name}`}
            className={styles.close}
            type="button"
            onClick={onClose}
          ><X size={15} /></button>
        </Tooltip>
      ) : null}
    </span>
  );
}
