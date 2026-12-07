import { awaitWithContext } from '@earendil-works/chord/context';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { BOT_NO_SPACE, BRAIN_LOOK_DEFAULT, brainLook as brainLookSchema } from '@miolo/contracts';
import { spaceManageAdd, spaceManageAddParameters, spaceManageBrainLook, spaceManageBrainLookParameters, spaceManageNoParameters, spaceManageUpdate, spaceManageUpdateParameters } from '../../types/space-manage.types';
import type { SpaceManage } from '../../types/space-manage.types';

function spaceManageToolOutput(value: object) {
  return { output: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

export function spaceManageToolsExtension(spaces: SpaceManage) {
  const types = defineTool({
    name: 'space_types',
    description: 'List the kinds of space this Miolo has (its installed modules), each with the bots it suggests. Call it before proposing a space.',
    parameters: spaceManageNoParameters,
    replay: 'safe',
    execute: async () => {
      const added = new Set(spaces.list().map((space) => space.module));

      return spaceManageToolOutput(spaces.types().map(({ id, name, description, single, bots }) => ({
        id,
        name,
        description,
        canAdd: !single || !added.has(id),
        suggestedBots: bots,
      })));
    },
  });

  const list = defineTool({
    name: 'space_list',
    description: 'List the spaces: their ID, label, module, whether they are on, and their bots.',
    parameters: spaceManageNoParameters,
    replay: 'safe',
    execute: async () => spaceManageToolOutput(spaces.list().filter((space) => space.id !== BOT_NO_SPACE).map((space) => ({
      id: space.id,
      label: space.label,
      module: space.module,
      on: space.enabled,
      bots: space.bots.map((bot) => ({ id: `${space.id}/${bot.id}`, name: bot.name })),
    }))),
  });

  const add = defineTool({
    name: 'space_add',
    description: 'Add a space of an installed module, with a label. The owner approves it first. Returns the new space ID, the spaceId for bot_create.',
    parameters: spaceManageAddParameters,
    replay: 'unsafe',
    execute: async (params, _api, context) => spaceManageToolOutput({ id: await awaitWithContext(spaces.add(spaceManageAdd.parse(params)), context) }),
  });

  const update = defineTool({
    name: 'space_update',
    description: 'Rename a space, turn it on or off, or show or hide the mini Board under its card. The owner approves it first.',
    parameters: spaceManageUpdateParameters,
    replay: 'unsafe',
    execute: async (params, _api, context) => {
      const { spaceId, label, on, peek } = spaceManageUpdate.parse(params);

      if (label !== undefined) {
        await awaitWithContext(spaces.rename({ instanceId: spaceId, label }), context);
      }

      if (on !== undefined) {
        await awaitWithContext(spaces.enable({ instanceId: spaceId, enabled: on }), context);
      }

      if (peek !== undefined) {
        await awaitWithContext(spaces.peek({ instanceId: spaceId, isPeekOn: peek }), context);
      }

      return spaceManageToolOutput(spaces.list().find((space) => space.id === spaceId) ?? { id: spaceId });
    },
  });

  const brainLook = defineTool({
    name: 'brain_look',
    description: 'Change how the brain in the middle of the home screen looks: brighter or darker, more or less glow, and the colour of each group of points. '
      + 'Call it with nothing to see the current look and the groups. The change shows at once and stays on this computer.',
    parameters: spaceManageBrainLookParameters,
    replay: 'unsafe',
    execute: async (params) => {
      const { brightness, glow, colours, reset } = spaceManageBrainLook.parse(params);
      const current = reset ? BRAIN_LOOK_DEFAULT : spaces.brainLook();
      const merged = { ...current.colours, ...colours };

      const next = brainLookSchema.parse({
        brightness: brightness ?? current.brightness,
        glow: glow ?? current.glow,
        colours: Object.fromEntries(Object.entries(merged).filter((entry): entry is [string, string] => entry[1] !== null)),
      });

      if (reset || brightness !== undefined || glow !== undefined || colours !== undefined) {
        await spaces.setBrainLook(next);
      }

      return spaceManageToolOutput({
        look: next,
        default: BRAIN_LOOK_DEFAULT,
        groups: spaces.brainGroups(),
      });
    },
  });

  return defineExtension({ name: 'miolo.space-manage', tools: [types, list, add, update, brainLook] });
}
