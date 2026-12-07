import { applyNodeChanges, Background, BackgroundVariant, Controls, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import { useState } from 'react';
import { WorkflowBox } from './workflow-box';
import styles from './workflow.module.css';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';
import type * as ReactTypes from '@xyflow/react';

const WORKFLOW_NODE_TYPES = { box: WorkflowBox };

interface WorkflowCanvasProps {
  nodes: ContractsTypes.WorkflowNode[];
  edges: ContractsTypes.WorkflowEdge[];
  run: ContractsTypes.WorkflowRun | null;
  onChange: (graph: Pick<ContractsTypes.Workflow, 'nodes' | 'edges'>) => void;
}

export function WorkflowCanvas({ nodes, edges, run, onChange }: WorkflowCanvasProps) {
  const [shown, setShown] = useState<Record<string, Pick<WorkflowTypes.WorkflowBox, 'measured' | 'selected'>>>({});

  const boxes: WorkflowTypes.WorkflowBox[] = nodes.map((node) => ({
    ...shown[node.id],
    id: node.id,
    type: 'box',
    position: { x: node.x, y: node.y },
    deletable: node.kind !== 'trigger',
    dragHandle: `.${styles.boxHead}`,
    data: { node, step: run?.steps.find((step) => step.nodeId === node.id) ?? null },
  }));

  const wires: ReactTypes.Edge[] = edges.map((edge) => {
    const step = run?.steps.find((each) => each.nodeId === edge.from);
    const isTaken = step?.status === 'done' && (edge.branch === null || step.output === edge.branch);

    return {
      id: edge.id,
      source: edge.from,
      target: edge.to,
      sourceHandle: edge.branch,
      className: styles.wire,
      animated: isTaken && run?.status === 'running',
      style: isTaken ? { stroke: 'var(--peach)' } : undefined,
    };
  });

  const workflowNodesChange = (changes: ReactTypes.NodeChange<WorkflowTypes.WorkflowBox>[]) => {
    const kept = changes.filter((change) => change.type !== 'remove' || nodes.find((node) => node.id === change.id)?.kind !== 'trigger');
    const moved = applyNodeChanges(kept, boxes);
    const ids = new Set(moved.map((box) => box.id));

    setShown(Object.fromEntries(moved.map((box) => [box.id, { measured: box.measured, selected: box.selected }])));

    if (!kept.some((change) => change.type === 'position' || change.type === 'remove')) {
      return;
    }

    onChange({
      nodes: moved.map((box) => ({
        ...box.data.node,
        x: Math.round(box.position.x),
        y: Math.round(box.position.y),
      })),
      edges: edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to)),
    });
  };

  const workflowEdgesChange = (changes: ReactTypes.EdgeChange[]) => {
    const removed = new Set(changes.flatMap((change) => (change.type === 'remove' ? [change.id] : [])));

    if (removed.size > 0) {
      onChange({ nodes, edges: edges.filter((edge) => !removed.has(edge.id)) });
    }
  };

  const workflowConnect = ({ source, target, sourceHandle }: ReactTypes.Connection) => {
    const branch = sourceHandle === 'yes' || sourceHandle === 'no' ? sourceHandle : null;

    if (source === target || edges.some((edge) => edge.from === source && edge.to === target && edge.branch === branch)) {
      return;
    }

    onChange({
      nodes,
      edges: [...edges, {
        id: crypto.randomUUID().slice(0, 8),
        from: source,
        to: target,
        branch,
      }],
    });
  };

  return (
    <ReactFlow
      fitView
      className={styles.canvas}
      colorMode="dark"
      deleteKeyCode={['Backspace', 'Delete']}
      edges={wires}
      fitViewOptions={{ maxZoom: 1, minZoom: 0.7, padding: 0.15 }}
      maxZoom={1.5}
      minZoom={0.3}
      nodes={boxes}
      nodeTypes={WORKFLOW_NODE_TYPES}
      proOptions={{ hideAttribution: true }}
      onConnect={workflowConnect}
      onEdgesChange={workflowEdgesChange}
      onNodesChange={workflowNodesChange}
    >
      <Background
        color="var(--white-a080)"
        gap={18}
        variant={BackgroundVariant.Dots}
      />
      <Controls
        className={styles.controls}
        showInteractive={false}
      />
    </ReactFlow>
  );
}
