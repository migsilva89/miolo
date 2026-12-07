import { OUTSIDE_MCP_MODE } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { windowRouter } from './rpc.procedures';
import type { RpcContext } from '../types/rpc.types';
import type * as ContractsTypes from '@miolo/contracts';

function rpcOutsideBot(context: RpcContext, target: ContractsTypes.BotTarget) {
  if (!context.instances.queries.botSettings(target).outsideAgents) {
    throw new Errors.NOT_FOUND({ resource: 'bot', resourceId: `${target.instanceId}/${target.botId}` });
  }

  return { instanceId: target.instanceId, botId: target.botId };
}

export const outside = {
  setup: windowRouter.outside.setup.handler(() => ({
    command: [process.execPath, Bun.main, OUTSIDE_MCP_MODE],
    dataDir: process.env.MIOLO_DATA_DIR ?? null,
  })),
  bots: windowRouter.outside.bots.handler(({ context }) => context.instances.queries.allBots().flatMap((target) => {
    const settings = context.instances.queries.botSettings(target);

    return settings.outsideAgents
      ? [{
        ...target,
        name: settings.name,
        space: context.instances.queries.bot(target).label,
        on: settings.on,
      }]
      : [];
  })),
  send: windowRouter.outside.send.handler(async ({ context, input: { agent, message, ...target } }) => ({
    deliveryId: await context.bots.actions.outsideSend({
      ...rpcOutsideBot(context, target),
      agent,
      message,
    }),
  })),
  wait: windowRouter.outside.wait.handler(async ({ context, input }) => context.bots.queries.outsideWait(input)),
  read: windowRouter.outside.read.handler(async ({ context, input: { agent, last, ...target } }) => context.bots.queries.outsideRead({
    ...rpcOutsideBot(context, target),
    agent,
    last,
  })),
};
