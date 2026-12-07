import { DialogClose, Tooltip } from '@miolo/ui';
import { Maximize2, Minimize2, X } from 'lucide-react';
import styles from './dialog-controls.module.css';

interface DialogControlsProps {
  isExpanded: boolean;
  onExpand: () => void;
}

export function DialogControls({ isExpanded, onExpand }: DialogControlsProps) {
  const ExpandIcon = isExpanded ? Minimize2 : Maximize2;

  return (
    <div className={styles.bar}>
      <span aria-hidden="true" className={styles.divider} />
      <Tooltip content={isExpanded ? 'Shrink' : 'Expand'} side="bottom">
        <button
          aria-label={isExpanded ? 'Shrink' : 'Expand'}
          className={styles.control}
          type="button"
          onClick={onExpand}
        ><ExpandIcon size={14} /></button>
      </Tooltip>
      <Tooltip content="Close" side="bottom">
        <DialogClose aria-label="Close" className={styles.control}><X size={15} /></DialogClose>
      </Tooltip>
    </div>
  );
}
