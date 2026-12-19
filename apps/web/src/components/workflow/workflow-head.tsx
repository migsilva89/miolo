import { Play, Plus, Square, Trash2 } from 'lucide-react';
import { rpc } from '../../services/rpc/rpc.client';
import dialog from '../dialog/dialog.module.css';
import { routineScheduleText } from '../routine/routine.utils';
import { WorkflowTests } from './workflow-tests';
import { WORKFLOW_RUN_LABELS } from './workflow.constants';
import styles from './workflow.module.css';
import { workflowWhen } from './workflow.utils';
import type * as ContractsTypes from '@miolo/contracts';

interface WorkflowHeadListProps {
  list: ContractsTypes.WorkflowSummary[];
  selectedId: string | null;
  now: number;
  spaces: Map<string, string>;
  onOpen: (workflowId: string) => void;
  onCreate: () => void;
}

export function WorkflowHeadList({ list, selectedId, now, spaces, onOpen, onCreate }: WorkflowHeadListProps) {
  return (
    <div
      aria-label="Workflows"
      className={dialog.rail}
      role="tablist"
    >
      <h2 className={dialog.railTitle}>Workflows</h2>
      {list.map((each) => (
        <button
          aria-selected={each.id === selectedId}
          className={`${dialog.tab} ${styles.item}`}
          key={each.id}
          role="tab"
          type="button"
          onClick={() => onOpen(each.id)}
        >
          <strong>{each.name}</strong>
          <span>{(each.instanceId === null ? null : spaces.get(each.instanceId)) ?? 'No space'}</span>
          <span>
            {[
              each.isEnabled ? null : 'Off',
              each.nextRunAt === null || now === 0 ? null : `next ${workflowWhen(each.nextRunAt, now)}`,
              each.lastRun ? WORKFLOW_RUN_LABELS[each.lastRun.status] : null,
            ].filter(Boolean).join(' · ') || 'Not run yet'}
          </span>
        </button>
      ))}
      <button
        className={styles.new}
        type="button"
        onClick={onCreate}
      ><Plus size={14} />New workflow</button>
    </div>
  );
}

interface WorkflowHeadPickerProps {
  list: ContractsTypes.WorkflowSummary[];
  selectedId: string | null;
  controls: React.ReactNode;
  onOpen: (workflowId: string) => void;
  onCreate: () => void;
}

export function WorkflowHeadPicker({ list, selectedId, controls, onOpen, onCreate }: WorkflowHeadPickerProps) {
  return (
    <div className={styles.picker}>
      <select
        aria-label="Workflow"
        className={styles.select}
        value={selectedId ?? ''}
        onChange={(event) => onOpen(event.target.value)}
      >
        {selectedId === null ? <option disabled value="">Pick a workflow</option> : null}
        {list.map((each) => (
          <option
            key={each.id}
            value={each.id}
          >{each.isEnabled ? each.name : `${each.name} · Off`}</option>
        ))}
      </select>
      <button
        className={styles.button}
        type="button"
        onClick={onCreate}
      ><Plus size={12} />New workflow</button>
      <span className={styles.grow} />
      {controls}
    </div>
  );
}

interface WorkflowHeadProps {
  draft: ContractsTypes.Workflow;
  runs: ContractsTypes.WorkflowRun[];
  shownRun: ContractsTypes.WorkflowRun | null;
  isRunning: boolean;
  now: number;
  spaces: Map<string, string>;
  onChange: (next: ContractsTypes.Workflow) => void;
  onMove: (instanceId: string | null) => void;
  onShowRun: (runId: string) => void;
  onRemove: () => void;
  onRun: () => void;
  onSaved: (workflow: ContractsTypes.Workflow) => void;
  onEvals: () => void;
  controls: React.ReactNode;
}

export function WorkflowHead(props: WorkflowHeadProps) {
  const { draft, runs, shownRun, isRunning, now, spaces, onChange, onMove, onShowRun, onRemove, onRun, onSaved, onEvals, controls } = props;
  const trigger = draft.nodes.find((node) => node.kind === 'trigger');

  let when = 'Runs when you press Run';

  if (trigger?.kind === 'trigger' && trigger.on) {
    when = 'Runs when something happens';
  } else if (trigger?.kind === 'trigger' && trigger.schedule) {
    when = routineScheduleText(trigger.schedule);
  }

  return (
    <header className={styles.head}>
      <input
        aria-label="Name"
        className={styles.name}
        value={draft.name}
        onChange={(event) => onChange({ ...draft, name: event.target.value })}
      />
      <label className={styles.switch}>
        <input
          checked={draft.isEnabled}
          type="checkbox"
          onChange={(event) => onChange({ ...draft, isEnabled: event.target.checked })}
        />
        On
      </label>
      <select
        aria-label="Space"
        className={styles.select}
        value={draft.instanceId ?? ''}
        onChange={(event) => onMove(event.target.value || null)}
      >
        <option value="">No space</option>
        {draft.instanceId !== null && !spaces.has(draft.instanceId) ? <option value={draft.instanceId}>A removed space</option> : null}
        {[...spaces].map(([id, label]) => (
          <option
            key={id}
            value={id}
          >{label}</option>
        ))}
      </select>
      <span className={styles.status}>{when}</span>
      <span className={styles.grow} />
      {runs.length > 0 ? (
        <select
          aria-label="History"
          className={styles.select}
          value={shownRun?.id ?? ''}
          onChange={(event) => onShowRun(event.target.value)}
        >
          {runs.map((each) => (
            <option
              key={each.id}
              value={each.id}
            >{`${each.trigger === 'test' ? 'Test · ' : ''}${WORKFLOW_RUN_LABELS[each.status]} · ${workflowWhen(each.startedAt, now)}`}</option>
          ))}
        </select>
      ) : null}
      <WorkflowTests
        draft={draft}
        isRunning={isRunning}
        shownRun={shownRun}
        onEvals={onEvals}
        onSaved={onSaved}
      />
      <button
        aria-label="Delete workflow"
        className={styles.icon}
        type="button"
        onClick={onRemove}
      ><Trash2 size={14} /></button>
      {isRunning ? (
        <button
          className={styles.button}
          type="button"
          onClick={() => void rpc.workflows.stop({ workflowId: draft.id })}
        ><Square size={12} />Stop</button>
      ) : (
        <button
          className={`${styles.button} ${styles.primary}`}
          type="button"
          onClick={onRun}
        ><Play size={12} />Run workflow</button>
      )}
      {controls}
    </header>
  );
}
