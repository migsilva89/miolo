import { makeMemoryService, memoryBotScope, memorySpaceScopeOf } from '@miolo/agents';
import { Errors } from '@miolo/errors';
import { authedRouter } from './rpc.procedures';
import type { RpcContext } from '../types/rpc.types';
import type { MemoryTarget } from '@miolo/contracts';

const memoryService = makeMemoryService();

function rpcMemoriesScope(context: RpcContext, { instanceId, botId }: MemoryTarget) {
  if (botId) {
    return memoryBotScope(context.instances.queries.bot({ instanceId, botId }).dir);
  }

  const space = context.instances.queries.running().find((candidate) => candidate.context.instanceId === instanceId);

  if (!space) {
    throw new Errors.NOT_FOUND({ resource: 'space', resourceId: instanceId });
  }

  return memorySpaceScopeOf(space.context.dataDir);
}

export const memories = {
  list: authedRouter.memories.list.handler(({ context, input }) => memoryService.queries.list(rpcMemoriesScope(context, input))),
  save: authedRouter.memories.save.handler(async ({ context, input: { memoryId, text, always, ...target } }) => {
    await memoryService.actions.change(rpcMemoriesScope(context, target), [memoryId ? {
      type: 'update',
      memoryId,
      text,
      always,
    } : {
      type: 'add',
      text,
      always: always ?? false,
    }]);
  }),
  giveBack: authedRouter.memories.giveBack.handler(async ({ context, input: { memoryId, ...target } }) => {
    await memoryService.actions.change(rpcMemoriesScope(context, target), [{ type: 'giveBack', memoryId }]);
  }),
  remove: authedRouter.memories.remove.handler(async ({ context, input: { memoryIds, ...target } }) => {
    await memoryService.actions.change(rpcMemoriesScope(context, target), memoryIds.map((memoryId) => ({ type: 'forget' as const, memoryId })));
  }),
};
