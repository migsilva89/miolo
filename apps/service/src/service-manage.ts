import { rpcBotsLoses, rpcBotsRemove } from '@miolo/core';
import { serviceActivity } from './service-activity';
import type { ServiceManage, ServiceManageParams } from './types/service.types';

export function serviceManage({ instances, cards, brain, bots, dataDir }: ServiceManageParams): ServiceManage {
  const removal = () => ({ bots: bots(), instances, cards, brain });

  return {
    get: (bot) => instances.queries.botSettings(bot),
    create: async (instanceId, values) => {
      const botId = instances.actions.botCreate({ instanceId, values });

      cards.actions.botsChanged(instanceId);
      await brain.actions.refresh();

      return botId;
    },
    set: async (bot, values) => {
      instances.actions.botSettings({ ...bot, values });
      void bots().actions.configure(bot);
      cards.actions.botsChanged(bot.instanceId);
      await brain.actions.refresh();
    },
    remove: async (bot, by) => rpcBotsRemove(removal(), bot, by),
    loses: async (bot) => rpcBotsLoses(removal(), bot),
    ...serviceActivity(dataDir),
  };
}
