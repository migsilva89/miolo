import { brainActionRefresh } from './brain-action.refresh';
import { brainQueryRead } from './brain-query.read';
import { brainQueryTools } from './brain-query.tools';
import { brainQueryWatch } from './brain-query.watch';
import { BRAIN_EMPTY } from './brain.constants';
import type * as BrainTypes from '../../types/brain.types';
import type { BotTarget } from '@miolo/agents';
import type { BrainReadInput } from '@miolo/contracts';

export function makeBrainService({ running, routines, look, notes }: Pick<BrainTypes.BrainServiceDeps, 'running' | 'routines' | 'look' | 'notes'>) {
  const deps: BrainTypes.BrainServiceDeps = {
    running,
    routines,
    look,
    notes,
    current: { graph: BRAIN_EMPTY, key: JSON.stringify(BRAIN_EMPTY), texts: new Map() },
    frames: new EventTarget(),
  };

  return {
    actions: {
      refresh: async () => brainActionRefresh(deps),
    },
    queries: {
      graph: () => deps.current.graph,
      groups: () => [...new Set(deps.current.graph.points.map((point) => point.group))],
      read: (input: BrainReadInput) => brainQueryRead(deps, input),
      tools: (target: Pick<BotTarget, 'dir'>) => brainQueryTools(deps, target),
      watch: (params: BrainTypes.BrainWatchParams) => brainQueryWatch(deps, params),
    },
  };
}

export type BrainService = ReturnType<typeof makeBrainService>;
