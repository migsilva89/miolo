import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { WorkflowEventSources } from '@miolo/contracts';

export function useWorkflowEvents() {
  const [sources, setSources] = useState<WorkflowEventSources>([]);

  useEffect(() => {
    void rpc.workflows.events().then(setSources, () => undefined);
  }, []);

  return sources;
}
