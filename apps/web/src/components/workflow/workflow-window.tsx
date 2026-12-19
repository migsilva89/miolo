import { Dialog, DialogContent } from '@miolo/ui';
import { useState } from 'react';
import { DialogControls } from '../dialog/dialog-controls';
import frame from '../dialog/dialog-frame.module.css';
import { WorkflowPanel } from './workflow-panel';
import styles from './workflow.module.css';
import type * as ContractsTypes from '@miolo/contracts';

interface WorkflowWindowProps {
  instances: ContractsTypes.InstanceSummary[];
  openId: string | null;
  onClose: () => void;
}

export function WorkflowWindow({ instances, openId, onClose }: WorkflowWindowProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <DialogContent
        bare
        className={`${frame.frame} ${styles.window}`}
        data-expanded={isExpanded || undefined}
        overlayClassName={frame.backdrop}
        title="Workflows"
      >
        <WorkflowPanel
          controls={(
            <DialogControls
              isExpanded={isExpanded}
              onExpand={() => setIsExpanded((current) => !current)}
            />
          )}
          instances={instances}
          openId={openId}
        />
      </DialogContent>
    </Dialog>
  );
}
