import { useEffect, useState } from 'react';
import { brainView } from '../components/brain/brain.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { BrainView } from '../types/brain.types';
import type { BrainGraph, InstanceSummary } from '@miolo/contracts';

const BRAIN_RETRY_MS = 1500;

export function useBrain(instances: InstanceSummary[]) {
  const [graph, setGraph] = useState<BrainGraph | null>(null);
  const [made, setMade] = useState<{ graph: BrainGraph; faces: string; view: BrainView } | null>(null);

  useEffect(() => {
    const watching = new AbortController();

    const brainWatch = async (): Promise<void> => {
      for await (const frame of await rpc.brain.watch(undefined, { signal: watching.signal })) {
        setGraph(frame);
      }
    };

    const brainKeep = async (): Promise<void> => {
      await brainWatch().catch(() => undefined);

      if (!watching.signal.aborted) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, BRAIN_RETRY_MS);
        });
        await brainKeep();
      }
    };

    void brainKeep();

    return () => watching.abort();
  }, []);

  if (!graph) {
    return null;
  }

  const faces = instances.map((instance) => `${instance.id}:${instance.bots.map((bot) => `${bot.id}=${bot.face.color}`).join(',')}`).join('|');

  if (made?.graph === graph && made.faces === faces) {
    return made.view;
  }

  const view = brainView(graph, instances);

  setMade({
    graph,
    faces,
    view,
  });

  return view;
}
