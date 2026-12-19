import { ReactFlowProvider } from '@xyflow/react';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useProviderModels } from '../../hooks/use-provider-models';
import { useWorkflowEvents } from '../../hooks/use-workflow-events';
import { rpc } from '../../services/rpc/rpc.client';
import { WorkflowAdd } from './workflow-add';
import { WorkflowBoxContext } from './workflow-box-context';
import { WorkflowCanvas } from './workflow-canvas';
import { WorkflowHead, WorkflowHeadList, WorkflowHeadPicker } from './workflow-head';
import { WORKFLOW_POLL_MS, WORKFLOW_SAVE_MS } from './workflow.constants';
import styles from './workflow.module.css';
import { workflowBlank, workflowBots, workflowNewNode, workflowSpaces } from './workflow.utils';
import type * as ContractsTypes from '@miolo/contracts';
import type { ReactNode } from 'react';

interface WorkflowPanelProps {
  instances: ContractsTypes.InstanceSummary[];
  instanceId?: string;
  openId?: string | null;
  controls: ReactNode;
}

export function WorkflowPanel({ instances, instanceId, openId = null, controls }: WorkflowPanelProps) {
  const models = useProviderModels();
  const events = useWorkflowEvents();
  const [list, setList] = useState<ContractsTypes.WorkflowSummary[]>([]);
  const [draft, setDraft] = useState<ContractsTypes.Workflow | null>(null);
  const [unsaved, setUnsaved] = useState<ContractsTypes.Workflow | null>(null);
  const [runs, setRuns] = useState<ContractsTypes.WorkflowRun[]>([]);
  const [shownRunId, setShownRunId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const pending = useRef<ContractsTypes.Workflow | null>(null);

  const isSpace = instanceId !== undefined;
  const spaces = workflowSpaces(instances);
  const shown = isSpace ? list.filter((each) => each.instanceId === instanceId) : list;

  const selectedId = draft?.id ?? null;
  const latest = runs.at(0) ?? null;
  const isRunning = latest?.status === 'running' || latest?.status === 'asking';
  const shownRun = runs.find((run) => run.id === shownRunId) ?? latest;

  const reloadList = async () => {
    const found = await rpc.workflows.list();

    setList(found);
    setNow(Date.now());

    return found;
  };

  const flush = () => {
    if (unsaved) {
      void rpc.workflows.save(unsaved).catch(() => undefined);
    }

    setUnsaved(null);
  };

  const open = async (workflowId: string) => {
    flush();
    setShownRunId(null);
    setRuns([]);
    setDraft(await rpc.workflows.get({ workflowId }));
  };

  useEffect(() => {
    void rpc.workflows.list().then(async (found) => {
      setList(found);
      setNow(Date.now());

      const mine = instanceId === undefined ? found : found.filter((each) => each.instanceId === instanceId);
      const first = mine.find((each) => each.id === openId) ?? mine.at(0);

      if (first) {
        setDraft(await rpc.workflows.get({ workflowId: first.id }));
      }
    });
  }, [openId, instanceId]);

  useEffect(() => {
    if (selectedId === null) {
      return;
    }

    let isLive = true;

    const workflowPoll = () => Promise.all([
      rpc.workflows.runs({ workflowId: selectedId }),
      rpc.workflows.get({ workflowId: selectedId }),
    ]).then(([found, fresh]) => {
      if (!isLive) {
        return;
      }

      setRuns(found);
      setDraft((current) => (current?.id === fresh.id ? { ...current, tests: fresh.tests } : current));
      setNow(Date.now());
    }, () => undefined);

    void workflowPoll();
    const timer = setInterval(() => void workflowPoll(), isRunning ? WORKFLOW_POLL_MS.running : WORKFLOW_POLL_MS.idle);

    return () => {
      isLive = false;
      clearInterval(timer);
    };
  }, [selectedId, isRunning]);

  useEffect(() => {
    pending.current = unsaved;

    if (!unsaved) {
      return;
    }

    const timer = setTimeout(() => {
      pending.current = null;

      void rpc.workflows.save(unsaved).then(async () => {
        setFailure(null);
        setList(await rpc.workflows.list());
      }, () => setFailure('Could not save: give it a name, and check that every wire joins two boxes and only a condition leads back.'));
    }, WORKFLOW_SAVE_MS);

    return () => clearTimeout(timer);
  }, [unsaved]);

  // SAFETY: leaving the tab or closing the window cancels the save timer above, so the last edit is saved here.
  useEffect(() => () => {
    if (pending.current) {
      void rpc.workflows.save(pending.current).catch(() => undefined);
    }
  }, []);

  const change = (next: ContractsTypes.Workflow) => {
    setDraft(next);
    setUnsaved(next);
  };

  const create = async () => {
    const made = await rpc.workflows.save(workflowBlank(`Workflow ${list.length + 1}`, instanceId ?? null));

    await reloadList();
    await open(made.id);
  };

  const move = async (next: string | null) => {
    if (!draft) {
      return;
    }

    setUnsaved(null);

    try {
      await rpc.workflows.save({ ...draft, instanceId: next });
      setFailure(null);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));

      return;
    }

    const found = await reloadList();

    if (!isSpace || next === instanceId) {
      setDraft({ ...draft, instanceId: next });

      return;
    }

    setDraft(null);
    setRuns([]);
    setShownRunId(null);

    const following = found.find((each) => each.instanceId === instanceId);

    if (following) {
      await open(following.id);
    }
  };

  const run = async (fromNodeId: string | null, isLastEvent = false) => {
    if (!draft) {
      return;
    }

    setUnsaved(null);

    try {
      await rpc.workflows.save(draft);

      const started = await rpc.workflows.run({
        workflowId: draft.id,
        fromNodeId,
        isLastEvent,
      });

      setShownRunId(null);
      setRuns((current) => [started, ...current]);
      setFailure(null);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  };

  const evals = async () => {
    if (!draft) {
      return;
    }

    try {
      await rpc.workflows.evals({ workflowId: draft.id });
      setRuns(await rpc.workflows.runs({ workflowId: draft.id }));
      setShownRunId(null);
      setFailure(null);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  };

  const remove = async () => {
    if (!draft) {
      return;
    }

    setUnsaved(null);
    await rpc.workflows.remove({ workflowId: draft.id });
    setDraft(null);
    setRuns([]);
    await reloadList();
  };

  const add = (kind: Parameters<typeof workflowNewNode>[0], at: { x: number; y: number }) => {
    if (draft) {
      change({ ...draft, nodes: [...draft.nodes, workflowNewNode(kind, at)] });
    }
  };

  const actions = draft ? {
    bots: workflowBots(instances),
    models,
    events,
    runId: shownRun?.id ?? null,
    isRunning,
    change: (node: ContractsTypes.WorkflowNode) => change({ ...draft, nodes: draft.nodes.map((each) => (each.id === node.id ? node : each)) }),
    runFrom: (nodeId: string) => {
      const box = draft.nodes.find((node) => node.id === nodeId);

      void (box?.kind === 'trigger' ? run(null, box.on !== null) : run(nodeId));
    },
    answer: (nodeId: string, approve: boolean) => {
      if (!shownRun) {
        return;
      }

      void rpc.workflows.answer({
        runId: shownRun.id,
        nodeId,
        approve,
      }).then(async () => setRuns(await rpc.workflows.runs({ workflowId: draft.id })));
    },
  } : null;

  const main = draft && actions ? (
    <section className={styles.main}>
      <WorkflowHead
        controls={controls}
        draft={draft}
        isRunning={isRunning}
        now={now}
        runs={runs}
        shownRun={shownRun}
        spaces={spaces}
        onChange={change}
        onEvals={() => void evals()}
        onMove={(next) => void move(next)}
        onRemove={() => void remove()}
        onRun={() => void run(null)}
        onSaved={(saved) => setDraft((current) => (current?.id === saved.id ? { ...current, tests: saved.tests } : current))}
        onShowRun={setShownRunId}
      />
      {failure ? <p className={styles.failure}>{failure}</p> : null}
      <div className={styles.board}>
        <WorkflowBoxContext value={actions}>
          <ReactFlowProvider>
            <WorkflowCanvas
              edges={draft.edges}
              nodes={draft.nodes}
              run={shownRun}
              onChange={(graph) => change({ ...draft, ...graph })}
            />
            <WorkflowAdd nodes={draft.nodes} onAdd={add} />
          </ReactFlowProvider>
        </WorkflowBoxContext>
      </div>
    </section>
  ) : (
    <section className={styles.empty}>
      {isSpace ? null : <div className={styles.emptyControls}>{controls}</div>}
      <p>A workflow passes work from bot to bot: one researches, another summarises, you approve, and it is sent.</p>
      <button
        className={`${styles.button} ${styles.primary}`}
        type="button"
        onClick={() => void create()}
      ><Plus size={13} />New workflow</button>
    </section>
  );

  if (!isSpace) {
    return (
      <>
        <WorkflowHeadList
          list={list}
          now={now}
          selectedId={selectedId}
          spaces={spaces}
          onCreate={() => void create()}
          onOpen={(workflowId) => void open(workflowId)}
        />
        {main}
      </>
    );
  }

  return (
    <div className={styles.panel}>
      {shown.length > 0 ? (
        <WorkflowHeadPicker
          controls={draft ? null : controls}
          list={shown}
          selectedId={selectedId}
          onCreate={() => void create()}
          onOpen={(workflowId) => void open(workflowId)}
        />
      ) : <div className={styles.picker}><span className={styles.grow} />{controls}</div>}
      {main}
    </div>
  );
}
