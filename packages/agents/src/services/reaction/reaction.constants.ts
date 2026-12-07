import { defineDoc } from '@earendil-works/pi-durable';
import type { ReactionDocument } from '../../types/reaction.types';

export const reactionDocument = defineDoc<ReactionDocument>({
  kind: 'miolo.reactions',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ reactions: {} }),
  checkpointWhen: () => false,
});
