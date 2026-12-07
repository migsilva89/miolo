import { BOT_NEW_PERMISSION } from '@miolo/contracts';
import { botManageCreate } from '../../types/bot-manage.types';
import { botManageArgs } from '../../types/bot.types';
import { collaborationBot } from '../collaboration/collaboration.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotGivenPermission, BotSettings } from '@miolo/contracts';

export function botManageProtected({ managesSpaces, spaces }: Pick<BotSettings, 'managesSpaces' | 'spaces'>): boolean {
  return managesSpaces || spaces.length > 0;
}

function botManageCount(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

async function botManageDeleteQuestion(deps: BotTypes.BotServiceDeps, botId: string): Promise<string> {
  const found = (() => {
    try {
      return collaborationBot(deps, botId);
    } catch {
      return null;
    }
  })();

  if (!found) {
    return `Delete the bot ${botId}? Its chats, memory and routines go with it. It cannot be undone.`;
  }

  const lost = await deps.manage.loses(found.params);

  return `Delete ${found.target.name} (${found.target.label})? This deletes ${botManageCount(lost.chats, 'chat', 'chats')}, ${botManageCount(lost.memories, 'memory', 'memories')} and ${botManageCount(lost.routines, 'routine', 'routines')}. It cannot be undone.`;
}

const BOT_MANAGE_ACCESS = {
  'read-only': 'read-only access: it only reads',
  'ask': 'access that asks you before every write',
  'auto': 'auto access: it writes what you asked for and asks about anything else',
  'full': 'full access: it writes without asking',
} as const satisfies Record<BotGivenPermission, string>;

function botManageCreateQuestion(args: BotTypes.BotToolArgs): string {
  const parsed = botManageCreate.safeParse(args);
  const { name, spaceId } = botManageArgs.parse(args);
  const access = BOT_MANAGE_ACCESS[parsed.success ? parsed.data.permission ?? BOT_NEW_PERMISSION : BOT_NEW_PERMISSION];

  return `Create the bot ${name ?? ''} in ${spaceId ?? ''} with ${access}? ${JSON.stringify(args)}`;
}

export function botManageQuestions(deps: BotTypes.BotServiceDeps): [string, (args: BotTypes.BotToolArgs) => string | Promise<string>][] {
  return [
    ['bot_create', botManageCreateQuestion],
    ['bot_update', (args) => `Change the settings of ${botManageArgs.parse(args).botId ?? 'a bot'}? ${JSON.stringify(args)}`],
    ['bot_delete', async (args) => botManageDeleteQuestion(deps, botManageArgs.parse(args).botId ?? '')],
    ['bot_swap_models', (args) => `Swap models on these bots? ${JSON.stringify(args)}`],
  ];
}
