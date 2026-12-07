import { reactionToggle } from './reaction.utils';
import type { ReactionServiceDeps, ReactionSetCall } from '../../types/reaction.types';

export async function reactionActionSet({ harness }: ReactionServiceDeps, { context, ...params }: ReactionSetCall) {
  await harness.commit(async (tx) => reactionToggle(tx, params), context);
}
