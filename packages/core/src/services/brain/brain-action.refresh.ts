import { brainCollect } from './brain.utils';
import type * as BrainTypes from '../../types/brain.types';

export async function brainActionRefresh({ running, routines, look, notes, current, frames }: BrainTypes.BrainServiceDeps): Promise<void> {
  const { graph: collected, texts } = await brainCollect(running(), routines, notes());
  const graph = { ...collected, look: look() };
  const key = JSON.stringify(graph);

  current.texts = texts;

  if (key !== current.key) {
    current.graph = graph;
    current.key = key;
    frames.dispatchEvent(new CustomEvent('frame', { detail: graph }));
  }
}
