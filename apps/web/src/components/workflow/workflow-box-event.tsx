import styles from './workflow.module.css';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

interface WorkflowBoxEventProps {
  node: Extract<ContractsTypes.WorkflowNode, { kind: 'trigger' }>;
  on: ContractsTypes.WorkflowOn;
  actions: WorkflowTypes.WorkflowBoxActions;
}

export function WorkflowBoxEvent({ node, on, actions }: WorkflowBoxEventProps) {
  const source = actions.events.find((each) => each.instanceId === on.instanceId);

  const set = (next: Partial<ContractsTypes.WorkflowOn>) => actions.change({ ...node, on: { ...on, ...next } });

  if (actions.events.length === 0) {
    return <p className={styles.hint}>No space offers events yet. Ask the Space Builder to add them to a space, then pick it here.</p>;
  }

  return (
    <>
      <select
        aria-label="Space"
        className={`${styles.select} nodrag`}
        value={on.instanceId}
        onChange={(event) => {
          const picked = actions.events.find((each) => each.instanceId === event.target.value);

          set({ instanceId: event.target.value, kind: picked?.kinds.at(0)?.id ?? '' });
        }}
      >
        {source ? null : <option value={on.instanceId}>Pick a space</option>}
        {actions.events.map((each) => (
          <option
            key={each.instanceId}
            value={each.instanceId}
          >{`${each.icon} ${each.label}`}</option>
        ))}
      </select>
      <select
        aria-label="Event"
        className={`${styles.select} nodrag`}
        title={source?.kinds.find((kind) => kind.id === on.kind)?.description}
        value={on.kind}
        onChange={(event) => set({ kind: event.target.value })}
      >
        {source?.kinds.some((kind) => kind.id === on.kind) ? null : <option value={on.kind}>Pick what happens</option>}
        {source?.kinds.map((kind) => (
          <option
            key={kind.id}
            value={kind.id}
          >{kind.label}</option>
        ))}
      </select>
      <input
        aria-label="Only when it mentions"
        className={`${styles.input} nodrag`}
        placeholder="Only when it mentions… (optional)"
        value={on.words}
        onChange={(event) => set({ words: event.target.value })}
      />
    </>
  );
}
