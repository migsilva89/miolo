import { Popover, PopoverContent, PopoverTrigger } from '@miolo/ui';
import { FlaskConical, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './workflow.module.css';
import type * as ContractsTypes from '@miolo/contracts';

interface WorkflowTestsSaveProps {
  draft: ContractsTypes.Workflow;
  run: ContractsTypes.WorkflowRun;
  onSaved: (workflow: ContractsTypes.Workflow) => void;
}

function WorkflowTestsSave({ draft, run, onSaved }: WorkflowTestsSaveProps) {
  const boxes = draft.nodes.flatMap((node) => (node.kind === 'bot' ? [node] : []));
  const [isOpen, setIsOpen] = useState(false);
  const [fromNodeId, setFromNodeId] = useState('');
  const [name, setName] = useState('');
  const [rule, setRule] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const chosen = fromNodeId === '' ? boxes.at(0)?.id ?? '' : fromNodeId;

  const save = async () => {
    try {
      onSaved(await rpc.workflows.testSave({
        workflowId: draft.id,
        runId: run.id,
        fromNodeId: chosen,
        name: name.trim() || `Test ${draft.tests.length + 1}`,
        rule,
      }));
      setIsOpen(false);
      setRule('');
      setName('');
      setFailure(null);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        className={styles.button}
        disabled={boxes.length === 0}
        type="button"
      >Save as test</PopoverTrigger>
      <PopoverContent
        align="end"
        className={styles.popover}
        side="bottom"
      >
        <p className={styles.lead}>Keep what this run produced before a box, redo from that box, and check the result.</p>
        <label className={styles.label}>
          Redo from
          <select
            className={styles.select}
            value={chosen}
            onChange={(event) => setFromNodeId(event.target.value)}
          >
            {boxes.map((node, index) => (
              <option
                key={node.id}
                value={node.id}
              >{`Bot box ${index + 1}${node.task ? ` · ${node.task.slice(0, 40)}` : ''}`}</option>
            ))}
          </select>
        </label>
        <label className={styles.label}>
          Name
          <input
            className={styles.input}
            placeholder={`Test ${draft.tests.length + 1}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className={styles.label}>
          The result passes when…
          <textarea
            className={styles.text}
            placeholder="The summary has at most 3 lines and names the competitor"
            rows={3}
            value={rule}
            onChange={(event) => setRule(event.target.value)}
          />
        </label>
        {failure ? <p className={styles.failure}>{failure}</p> : null}
        <button
          className={`${styles.button} ${styles.primary}`}
          disabled={rule.trim() === ''}
          type="button"
          onClick={() => void save()}
        >Save test</button>
      </PopoverContent>
    </Popover>
  );
}

interface WorkflowTestsProps {
  draft: ContractsTypes.Workflow;
  shownRun: ContractsTypes.WorkflowRun | null;
  isRunning: boolean;
  onSaved: (workflow: ContractsTypes.Workflow) => void;
  onEvals: () => void;
}

export function WorkflowTests({ draft, shownRun, isRunning, onSaved, onEvals }: WorkflowTestsProps) {
  const passed = draft.tests.filter((test) => test.lastResult?.status === 'passed').length;
  const isChecked = draft.tests.some((test) => test.lastResult);

  return (
    <>
      {shownRun?.status === 'done' && shownRun.trigger !== 'test' ? (
        <WorkflowTestsSave
          draft={draft}
          run={shownRun}
          onSaved={onSaved}
        />
      ) : null}
      {draft.tests.length > 0 ? (
        <Popover>
          <PopoverTrigger className={styles.button} type="button">
            <FlaskConical size={12} />
            {isChecked ? `Tests ${passed}/${draft.tests.length}` : `Tests ${draft.tests.length}`}
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className={styles.popover}
            side="bottom"
          >
            {draft.tests.map((test) => (
              <div className={styles.test} key={test.id}>
                <div className={styles.testHead}>
                  <strong>{test.name}</strong>
                  <span className={styles.verdict} data-status={test.lastResult?.status}>{test.lastResult?.status ?? 'not run'}</span>
                  <button
                    aria-label={`Remove ${test.name}`}
                    className={styles.icon}
                    type="button"
                    onClick={() => void rpc.workflows.testRemove({ workflowId: draft.id, testId: test.id }).then(onSaved)}
                  ><Trash2 size={12} /></button>
                </div>
                <span>{test.rule}</span>
                {test.lastResult?.status === 'failed' ? <span className={styles.reason}>{test.lastResult.reason}</span> : null}
              </div>
            ))}
          </PopoverContent>
        </Popover>
      ) : null}
      {draft.tests.length > 0 ? (
        <button
          className={styles.button}
          disabled={isRunning}
          type="button"
          onClick={onEvals}
        >Run evals</button>
      ) : null}
    </>
  );
}
