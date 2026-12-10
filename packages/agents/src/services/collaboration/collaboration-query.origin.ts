import { collaborationHops } from '../../types/collaboration.types';
import { ROUTINE } from '../routine/routine.constants';
import { collaborationQueryInput } from './collaboration-query.input';
import { COLLABORATION_KINDS } from './collaboration.constants';
import type { Context } from '@earendil-works/chord/context';
import type { ToolExecutionApi } from '@earendil-works/pi-durable';

export async function collaborationQueryOrigin(api: ToolExecutionApi, context: Context): Promise<number> {
  const input = await collaborationQueryInput(async (cursor) => api.commit(async (tx) => tx.scanEntries({ conversationId: api.conversationId, order: 'descending' }, 50, cursor), context), { isOwnerAnswerInput: true });

  if (!input) {
    return Number.POSITIVE_INFINITY;
  }

  const isFromBot = COLLABORATION_KINDS.has(input.kind) || input.kind === ROUTINE.proposal;

  return isFromBot ? collaborationHops.safeParse(input.data).data?.hops ?? Number.POSITIVE_INFINITY : 0;
}
