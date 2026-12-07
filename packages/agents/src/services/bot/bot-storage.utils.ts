import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { lstat, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { subagentAgents } from '../subagent/subagent.constants';
import { botChat } from './bot-chat.utils';
import { BOT_CHAT_WHOLE } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

async function botStorageSize(path: string): Promise<number> {
  const info = await lstat(path).catch(() => null);

  if (!info) {
    return 0;
  }

  if (!info.isDirectory()) {
    return info.size;
  }

  const names = await readdir(path).catch(() => []);
  const sizes = await Promise.all(names.map(async (name) => botStorageSize(join(path, name))));

  return sizes.reduce((total, size) => total + size, 0);
}

export async function botStorageSum(dir: string, names: string[]): Promise<number> {
  const sizes = await Promise.all(names.map(async (name) => botStorageSize(join(dir, name))));

  return sizes.reduce((total, size) => total + size, 0);
}

export async function botStorageChats(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<BotTypes.BotStorageChat[]> {
  const open = await botOpen(deps, params);
  const agents = (await open.harness.snapshot(subagentAgents, open.conversation.id, BACKGROUND_CONTEXT))?.agents ?? {};

  const found = await Promise.all(Object.entries(agents).map(async ([name, { conversationId }]) => ({
    name,
    conversation: await open.harness.conversation(conversationId, BACKGROUND_CONTEXT),
  })));

  const conversations = [{ name: 'Main chat', conversation: open.conversation }, ...found];

  return Promise.all(conversations.flatMap(({ name, conversation }) => (conversation ? [{ name, conversation }] : [])).map(async ({ name, conversation }) => {
    const watch = await conversation.watch(BACKGROUND_CONTEXT, BOT_CHAT_WHOLE);

    await watch.stop();

    return {
      name,
      at: botChat(watch.value, null).messages.at(-1)?.at ?? null,
      weight: Buffer.byteLength(JSON.stringify(watch.value)),
    };
  }));
}
