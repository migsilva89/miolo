import { Tooltip } from '@miolo/ui';
import { Workflow } from 'lucide-react';
import toolStyles from '../home/home-tools.module.css';
import { WorkflowWindow } from './workflow-window';
import styles from './workflow.module.css';
import type * as ContractsTypes from '@miolo/contracts';

interface WorkflowRootProps {
  instances: ContractsTypes.InstanceSummary[];
  state: ContractsTypes.WorkflowState;
  openId: string | null | undefined;
  onOpen: (workflowId: string | null | undefined) => void;
}

export function WorkflowRoot({ instances, state, openId, onOpen }: WorkflowRootProps) {
  const waiting = state.asking.length;

  return (
    <>
      <Tooltip content="Workflows" side="bottom">
        <button
          aria-label={waiting > 0 ? `Workflows, ${waiting} waiting for you` : 'Workflows'}
          className={toolStyles.tool}
          data-on={openId !== undefined || undefined}
          type="button"
          onClick={() => onOpen(openId === undefined ? null : undefined)}
        >
          <Workflow size={16} />
          {waiting > 0 ? <span className={styles.count}>{waiting}</span> : null}
        </button>
      </Tooltip>
      {openId === undefined ? null : (
        <WorkflowWindow
          instances={instances}
          openId={openId}
          onClose={() => onOpen(undefined)}
        />
      )}
    </>
  );
}
