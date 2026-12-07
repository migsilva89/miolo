import { Dialog, DialogContent } from '@miolo/ui';
import { ReactFlowProvider } from '@xyflow/react';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useProviderModels } from '../../hooks/use-provider-models';
import { useWorkflowEvents } from '../../hooks/use-workflow-events';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogControls } from '../dialog/dialog-controls';
import frame from '../dialog/dialog-frame.module.css';
import { WorkflowAdd } from './workflow-add';
import { WorkflowBoxContext } from './workflow-box-context';
import { WorkflowCanvas } from './workflow-canvas';
import { WorkflowHead, WorkflowHeadList } from './workflow-head';
import { WORKFLOW_POLL_MS, WORKFLOW_SAVE_MS } from './workflow.constants';
import styles from './workflow.module.css';
import { workflowBlank, workflowBots, workflowNewNode } from './workflow.utils';
import type * as ContractsTypes from '@miolo/contracts';

interface WorkflowWindowProps {
  instances: ContractsTypes.InstanceSummary[];
  openId: string | null;
  onClose: () => void;
}

export function WorkflowWindow({ instances, openId, onClose }: WorkflowWindowProps) {
  const models = useProviderModels();
  const events = useWorkflowEvents();
  const [list, setList] = useState<ContractsTypes.WorkflowSummary[]>([]);
  const [draft, setDraft] = useState<ContractsTypes.Workflow | null>(null);
  const [unsaved, setUnsaved] = useState<ContractsTypes.Workflow | null>(null);
  const [runs, setRuns] = useState<ContractsTypes.WorkflowRun[]>([]);
  const [shownRunId, setShownRunId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);

  const controls = (
    <DialogControls
      isExpanded={isExpanded}
      onExpand={() => setIsExpanded((current) => !current)}
    />
  );

  const selectedId = draft?.id ?? null;
  const latest = runs.at(0) ?? null;
  const isRunning = latest?.status === 'running' || latest?.status === 'asking';
  const shownRun = runs.find((run) => run.id === shownRunId) ?? latest;

  const reloadList = async () => {
    setList(await rpc.workflows.list());
    setNow(Date.now());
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

      const first = found.find((each) => each.id === openId) ?? found.at(0);

      if (first) {
        setDraft(await rpc.workflows.get({ workflowId: first.id }));
      }
    });
  }, [openId]);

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
    if (!unsaved) {
      return;
    }

    const timer = setTimeout(() => {
      void rpc.workflows.save(unsaved).then(async () => {
        setFailure(null);
        setList(await rpc.workflows.list());
      }, () => setFailure('Could not save: give it a name, and check that every wire joins two boxes and only a condition leads back.'));
    }, WORKFLOW_SAVE_MS);

    return () => clearTimeout(timer);
  }, [unsaved]);

  const change = (next: ContractsTypes.Workflow) => {
    setDraft(next);
    setUnsaved(next);
  };

  const create = async () => {
    const made = await rpc.workflows.save(workflowBlank(`Workflow ${list.length + 1}`));

    await reloadList();
    await open(made.id);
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

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (isOpen) {
          return;
        }

        flush();
        onClose();
      }}
    >
      <DialogContent
        bare
        className={`${frame.frame} ${styles.window}`}
        data-expanded={isExpanded || undefined}
        overlayClassName={frame.backdrop}
        title="Workflows"
      >
        <WorkflowHeadList
          list={list}
          now={now}
          selectedId={selectedId}
          onCreate={() => void create()}
          onOpen={(workflowId) => void open(workflowId)}
        />
        {draft && actions ? (
          <section className={styles.main}>
            <WorkflowHead
              controls={controls}
              draft={draft}
              isRunning={isRunning}
              now={now}
              runs={runs}
              shownRun={shownRun}
              onChange={change}
              onEvals={() => void evals()}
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
            <div className={styles.emptyControls}>{controls}</div>
            <p>A workflow passes work from bot to bot: one researches, another summarises, you approve, and it is sent.</p>
            <button
              className={`${styles.button} ${styles.primary}`}
              type="button"
              onClick={() => void create()}
            ><Plus size={13} />New workflow</button>
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}
