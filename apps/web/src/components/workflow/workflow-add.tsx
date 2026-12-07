import { useReactFlow } from '@xyflow/react';
import { Bell, Bot, GitBranch, Hand } from 'lucide-react';
import styles from './workflow.module.css';
import type * as ContractsTypes from '@miolo/contracts';
import type { MouseEvent } from 'react';

const WORKFLOW_ADD = [
  { kind: 'bot', label: 'Bot', icon: Bot },
  { kind: 'condition', label: 'Condition', icon: GitBranch },
  { kind: 'approval', label: 'Approval', icon: Hand },
  { kind: 'end', label: 'At the end', icon: Bell },
] as const;

const WORKFLOW_ADD_BOX = { width: 250, height: 120, step: 40 };

interface WorkflowAddProps {
  nodes: ContractsTypes.WorkflowNode[];
  onAdd: (kind: (typeof WORKFLOW_ADD)[number]['kind'], at: { x: number; y: number }) => void;
}

export function WorkflowAdd({ nodes, onAdd }: WorkflowAddProps) {
  const flow = useReactFlow();

  const workflowAddPlace = (event: MouseEvent<HTMLButtonElement>) => {
    const board = event.currentTarget.closest(`.${styles.board}`)?.getBoundingClientRect();
    const centre = board ? flow.screenToFlowPosition({ x: board.left + board.width / 2, y: board.top + board.height / 2 }) : { x: 0, y: 0 };
    let at = { x: Math.round(centre.x - WORKFLOW_ADD_BOX.width / 2), y: Math.round(centre.y - WORKFLOW_ADD_BOX.height / 2) };

    while (nodes.some((node) => Math.abs(node.x - at.x) < WORKFLOW_ADD_BOX.step && Math.abs(node.y - at.y) < WORKFLOW_ADD_BOX.step)) {
      at = { x: at.x + WORKFLOW_ADD_BOX.step, y: at.y + WORKFLOW_ADD_BOX.step };
    }

    return at;
  };

  return (
    <div className={styles.add}>
      {WORKFLOW_ADD.map(({ kind, label, icon: Icon }) => (
        <button
          className={styles.button}
          key={kind}
          type="button"
          onClick={(event) => onAdd(kind, workflowAddPlace(event))}
        ><Icon size={13} />{label}</button>
      ))}
    </div>
  );
}
