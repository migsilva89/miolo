import { getSupportedThinkingLevels } from '@earendil-works/pi-ai/models';
import { defineExtension, defineTool, hook, ToolTask } from '@earendil-works/pi-durable';
import { BOT_NEW_PERMISSION, botSettings } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { Type } from 'typebox';
import { botManageActivityList, botManageCreate, botManageCreateParameters, botManageDelete, botManageDeleteParameters, botManageGet, botManageGetParameters, botManageSwapModels, botManageSwapModelsParameters, botManageUpdate, botManageUpdateParameters } from '../../types/bot-manage.types';
import { botResourcesSharedSkills } from '../bot/bot-resources.utils';
import { botToolKey } from '../bot/bot-tool.utils';
import { collaborationBot } from '../collaboration/collaboration.utils';
import { botManageActionSwapModels } from './bot-manage-action.swap-models';
import { botManageProtected } from './bot-manage.utils';
import type * as BotTypes from '../../types/bot.types';

function botManageToolRefusal(botId: string): string {
  return `${botId} looks after spaces, so a bot never deletes it; the owner deletes it in its bot menu.`;
}

function botManageToolOutput(value: object) {
  return { output: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

export function botManageToolsExtension(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget) {
  const botManageToolFind = (botId: string | undefined) => collaborationBot(deps, botId ?? botToolKey(target));

  const get = defineTool({
    name: 'bot_get',
    description: 'Get a bot\'s settings by its bot ID, or your own.',
    parameters: botManageGetParameters,
    replay: 'safe',
    execute: async (params) => {
      const { params: found } = botManageToolFind(botManageGet.parse(params).botId);

      return botManageToolOutput({ id: botToolKey(found), ...deps.manage.get(found) });
    },
  });

  const create = defineTool({
    name: 'bot_create',
    description: 'Create a bot in a space using an available model. The owner approves it first. List bots before retrying an interrupted call.',
    parameters: botManageCreateParameters,
    replay: 'unsafe',
    execute: async (params) => {
      const { spaceId, permission, ...input } = botManageCreate.parse(params);

      if (permission && !target.managesSpaces) {
        return botManageToolOutput({ error: 'Only a bot that looks after spaces may choose a new bot\'s access. Leave permission out.' });
      }

      const values = botSettings.parse({
        on: true,
        face: { body: 'circle', color: 'blue' },
        model: null,
        fallback: null,
        thinking: null,
        instructions: '',
        ...input,
        permission: permission ?? BOT_NEW_PERMISSION,
      });

      return botManageToolOutput({ id: `${spaceId}/${await deps.manage.create(spaceId, values)}` });
    },
  });

  const update = defineTool({
    name: 'bot_update',
    description: 'Change a bot\'s settings; omitted fields stay as they are. The owner approves it first. It cannot change permissions or secrets.',
    parameters: botManageUpdateParameters,
    replay: 'unsafe',
    execute: async (params) => {
      const { botId, ...change } = botManageUpdate.parse(params);
      const { params: found } = botManageToolFind(botId);

      await deps.manage.set(found, botSettings.parse({ ...deps.manage.get(found), ...change }));

      return botManageToolOutput({ id: botToolKey(found), ...deps.manage.get(found) });
    },
  });

  const remove = defineTool({
    name: 'bot_delete',
    description: 'Delete a bot with its chats, memory and routines, when the owner asked for it or agreed in the chat; turning it off with bot_update is the first choice when unsure. The owner approves every deletion. It never deletes a bot that manages spaces. List bots before retrying an interrupted call.',
    parameters: botManageDeleteParameters,
    replay: 'unsafe',
    execute: async (params) => {
      const { params: found } = botManageToolFind(botManageDelete.parse(params).botId);

      if (botManageProtected(deps.manage.get(found))) {
        throw new Errors.FORBIDDEN({ internal: botManageToolRefusal(botToolKey(found)) });
      }

      await deps.manage.remove(found, {
        by: 'bot',
        instanceId: target.instanceId,
        botId: target.botId,
      });

      return botManageToolOutput({ deleted: botToolKey(found) });
    },
  });

  const swapModels = defineTool({
    name: 'bot_swap_models',
    description: 'Replace a matching model on selected bots, optionally their fallback models too. The owner approves it first.',
    parameters: botManageSwapModelsParameters,
    replay: 'unsafe',
    execute: async (params) => botManageToolOutput(await botManageActionSwapModels(deps, botManageSwapModels.parse(params))),
  });

  const catalog = defineTool({
    name: 'bot_catalog',
    description: 'List the shared skills and the MCP servers a bot can use.',
    parameters: botManageGetParameters,
    replay: 'safe',
    execute: async (params) => {
      const found = botManageToolFind(botManageGet.parse(params).botId);

      return botManageToolOutput({ skills: botResourcesSharedSkills(), mcp: await deps.mcp.queries.catalog(found.target) });
    },
  });

  const models = defineTool({
    name: 'bot_model_list',
    description: 'List the available models and their thinking levels.',
    parameters: Type.Object({}, { additionalProperties: false }),
    replay: 'safe',
    execute: async () => botManageToolOutput((await deps.models.models.getAvailable()).map((model) => ({
      provider: model.provider,
      id: model.id,
      name: model.name,
      thinkingLevels: getSupportedThinkingLevels(model),
    }))),
  });

  const activity = defineTool({
    name: 'activity_list',
    description: 'Read the activity log, newest first: which bot created, changed or deleted bots, spaces, routines and modules, and which spaces and bots were removed or restored from the window or the phone. Filter by a bot ID to see one bot\'s calls.',
    parameters: Type.Object({
      limit: Type.Optional(Type.Integer({
        minimum: 1,
        maximum: 200,
        description: 'How many lines, 50 by default.',
      })),
      botId: Type.Optional(Type.String({ description: 'Only this bot\'s calls, as "<space id>/<bot id>".' })),
    }, { additionalProperties: false }),
    replay: 'safe',
    execute: async (params) => {
      const lines = deps.manage.activity(botManageActivityList.parse(params));

      return { output: [{ type: 'text' as const, text: lines.length === 0 ? 'Nothing logged yet.' : lines.join('\n') }] };
    },
  });

  const refuseProtected = hook(ToolTask, {
    beforeTool: (call) => {
      const parsed = botManageDelete.safeParse(call.arguments);

      if (call.name !== 'bot_delete' || !parsed.success) {
        return undefined;
      }

      const found = deps.all().find((bot) => botToolKey(bot) === parsed.data.botId);

      return found && botManageProtected(deps.manage.get(found)) ? { block: botManageToolRefusal(parsed.data.botId) } : undefined;
    },
  });

  return defineExtension({
    name: 'miolo.bot-manage',
    tools: [get, create, update, swapModels, catalog, models, ...(target.managesSpaces ? [remove, activity] : [])],
    hooks: target.managesSpaces ? [refuseProtected] : [],
  });
}
