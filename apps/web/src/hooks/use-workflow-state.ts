import { useEffect, useRef, useState } from 'react';
import { WORKFLOW_STATE_POLL_MS } from '../components/workflow/workflow.constants';
import { noticeWorkflow } from '../services/notice/notice.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { WorkflowState } from '@miolo/contracts';

export function useWorkflowState() {
  const [state, setState] = useState<WorkflowState>({ asking: [], ended: [] });
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    let isLive = true;

    const workflowStateLoad = () => rpc.workflows.state().then((found) => {
      if (!isLive) {
        return;
      }

      const known = seen.current;

      for (const ended of found.ended) {
        if (known && !known.has(ended.runId)) {
          noticeWorkflow(ended.workflowName, ended.text);
        }
      }

      seen.current = new Set(found.ended.map((ended) => ended.runId));
      setState(found);
    }, () => undefined);

    void workflowStateLoad();
    const timer = setInterval(() => void workflowStateLoad(), WORKFLOW_STATE_POLL_MS);

    return () => {
      isLive = false;
      clearInterval(timer);
    };
  }, []);

  return state;
}
