import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { ATTACHMENT_FOLDER } from '../attachment/attachment.constants';
import { memoryBotScope, memoryUpdate } from '../memory/memory.utils';
import { recallClose } from '../recall/recall.utils';
import { botActionClose } from './bot-action.close';
import { botActionStop } from './bot-action.stop';
import { botPlansRead, botPlansWrite } from './bot-plans.utils';
import { botToolKey } from './bot-tool.utils';
import { BOT_STORAGE_CHAT_FILES, BOT_STORE } from './bot.constants';
import { botOpen, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionClearHistory(deps: BotTypes.BotServiceDeps, { instanceId, botId }: BotTypes.BotTargetParams): Promise<void> {
  const params = { instanceId, botId };
  const target = botTarget(deps, params);

  await botActionStop(deps, params);

  const plans = await botPlansRead(await botOpen(deps, params));

  await botActionClose(deps, params);
  recallClose(target.dir);

  await Promise.all([...BOT_STORAGE_CHAT_FILES, `${BOT_STORE}-shm`, ATTACHMENT_FOLDER].map(async (name) => rm(join(target.dir, name), {
    recursive: true,
    force: true,
  })));

  await memoryUpdate(memoryBotScope(target.dir), (file) => ({
    ...file,
    usageEvents: [],
    usageResetAt: Date.now(),
    learningUndated: false,
  }));

  await botPlansWrite(await botOpen(deps, params), params, plans);
  deps.chatEvents.dispatchEvent(new Event(botToolKey(params)));
}
