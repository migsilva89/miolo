import { Tooltip } from '@miolo/ui';
import { Maximize2, Minimize2 } from 'lucide-react';
import styles from './dialog.module.css';

interface DialogExpandProps {
  className?: string;
  isExpanded: boolean;
  onExpand: () => void;
}

export function DialogExpand({ className = styles.expand, isExpanded, onExpand }: DialogExpandProps) {
  const ExpandIcon = isExpanded ? Minimize2 : Maximize2;

  return (
    <Tooltip
      content={isExpanded ? 'Shrink' : 'Expand'}
      side="bottom"
    >
      <button
        aria-label={isExpanded ? 'Shrink' : 'Expand'}
        className={className}
        type="button"
        onClick={onExpand}
      ><ExpandIcon size={14} /></button>
    </Tooltip>
  );
}
