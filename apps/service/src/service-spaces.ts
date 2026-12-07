import type { ServiceSpaces, ServiceSpacesParams } from './types/service.types';

export function serviceSpaces({ instances, cards, brain, close }: ServiceSpacesParams): ServiceSpaces {
  return {
    types: () => instances.queries.moduleList(),
    list: () => cards.queries.list(),
    add: async (input) => {
      const instanceId = instances.actions.add(input);

      await cards.actions.refresh();

      return instanceId;
    },
    rename: async (input) => {
      instances.actions.rename(input);
      void cards.actions.refresh();
    },
    enable: async (input) => {
      if (!input.enabled) {
        await close(input);
      }

      instances.actions.setEnabled(input);
      void cards.actions.refresh().then(async () => (input.enabled ? cards.actions.round(input.instanceId, { isFresh: true }) : null));
    },
    peek: async (input) => {
      instances.actions.peek(input);
      void cards.actions.refresh();
    },
    brainLook: () => instances.queries.brainLook(),
    brainGroups: () => brain.queries.groups(),
    setBrainLook: async (look) => {
      instances.actions.brainLook(look);
      await brain.actions.refresh();
    },
    accountUse: async (input) => {
      const key = instances.actions.accountUse(input);

      await cards.actions.round(input.instanceId, { isFresh: true });

      return key;
    },
  };
}
