import { readdir } from 'node:fs/promises';
import { botStorageChats, botStorageSum } from './bot-storage.utils';
import { BOT_STORAGE_CHAT_FILES, BOT_STORAGE_MEMORY_ENTRIES, BOT_STORAGE_SKIPPED } from './bot.constants';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotStorage } from '@miolo/contracts';

export async function botQueryStorage(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<Omit<BotStorage, 'artifacts'>> {
  const { dir } = botTarget(deps, params);
  const names = await readdir(dir).catch(() => []);

  const [chatHistory, memory, attachments, chats] = await Promise.all([
    botStorageSum(dir, BOT_STORAGE_CHAT_FILES),
    botStorageSum(dir, BOT_STORAGE_MEMORY_ENTRIES),
    botStorageSum(dir, names.filter((name) => !BOT_STORAGE_SKIPPED.includes(name))),
    botStorageChats(deps, params),
  ]);

  const weight = chats.reduce((total, chat) => total + chat.weight, 0);

  return {
    chatHistory,
    attachments,
    memory,
    chats: chats.map(({ name, at, weight: part }) => ({
      name,
      at,
      size: weight === 0 ? 0 : Math.round(chatHistory * part / weight),
    })),
  };
}
