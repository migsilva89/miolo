import { Tooltip } from '@miolo/ui';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import styles from './space-maximize.module.css';

interface SpaceMaximizeProps {
  isMaximized: boolean;
  onToggle: () => void;
}

export function SpaceMaximize({ isMaximized, onToggle }: SpaceMaximizeProps) {
  const Icon = isMaximized ? PanelRightClose : PanelRightOpen;
  const label = isMaximized ? 'Show the chat' : 'Widen the side panel';

  return (
    <Tooltip content={label} side="bottom">
      <button
        aria-label={label}
        aria-pressed={isMaximized}
        className={styles.maximize}
        type="button"
        onClick={onToggle}
      ><Icon size={15} /></button>
    </Tooltip>
  );
}
