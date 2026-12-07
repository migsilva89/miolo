import { Errors } from '@miolo/errors';
import type * as BrainTypes from '../../types/brain.types';
import type { BrainReadInput, BrainReadResult } from '@miolo/contracts';

export function brainQueryRead({ current }: BrainTypes.BrainServiceDeps, { id }: BrainReadInput): BrainReadResult {
  const point = current.graph.points.find((candidate) => candidate.id === id);

  if (!point) {
    throw new Errors.NOT_FOUND({ resource: 'brain point', resourceId: id });
  }

  return { id, label: point.label, text: current.texts.get(id) ?? point.excerpt };
}
