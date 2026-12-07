import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { collaborationPrivateBinding, collaborationPrivateContext, collaborationStore } from '../collaboration/collaboration.constants';
import { botChatFrame } from './bot-chat.utils';
import { botTalkStoreList } from './bot-talk-store.utils';
import { botToolKey } from './bot-tool.utils';
import { BOT_TALK } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { BotChat, BotTalk, BotTalkTarget } from '@miolo/contracts';

export async function* botTalkWatch(deps: BotTypes.BotServiceDeps, signal?: AbortSignal): AsyncGenerator<BotTalk[]> {
  const listening = new AbortController();

  const changes = new ReadableStream<BotTalk[]>({
    start(controller) {
      controller.enqueue(botTalkStoreList(deps));
      deps.chatEvents.addEventListener(BOT_TALK.event, () => controller.enqueue(botTalkStoreList(deps)), { signal: listening.signal });
      signal?.addEventListener('abort', () => controller.close(), { once: true });
    },
  });

  try {
    for await (const talks of changes) {
      yield talks;
    }
  } finally {
    listening.abort();
  }
}

export async function botTalkRead(deps: BotTypes.BotServiceDeps, { conversationId, fromInstanceId, fromBotId, ...params }: BotTalkTarget): Promise<BotChat> {
  const open = await botOpen(deps, params);
  const found = conversationId ?? await botTalkFind(deps, open, fromInstanceId, fromBotId);

  if (found === null) {
    throw new Errors.NOT_FOUND({ resource: 'conversation', resourceId: `${params.instanceId}/${params.botId}` });
  }

  // SAFETY: the id is checked just below: only a conversation another bot opened privately with this one is read.
  const id = found as PiDurableTypes.ConversationId;
  const context = await open.harness.snapshot(collaborationPrivateContext, id, BACKGROUND_CONTEXT);
  const conversation = context?.senderId ? await open.harness.conversation(id, BACKGROUND_CONTEXT) : undefined;

  if (!conversation) {
    return botTalkReadOwners(deps, { ...params, conversationId: found });
  }

  const watch = await conversation.watch(BACKGROUND_CONTEXT);

  await watch.stop();

  return botChatFrame(deps, params, { ...open, conversation }, watch.value);
}

async function botTalkFind(deps: BotTypes.BotServiceDeps, open: BotTypes.BotOpen, fromInstanceId?: string, fromBotId?: string): Promise<number | null> {
  if (fromInstanceId === undefined || fromBotId === undefined) {
    return null;
  }

  const sender = await botOpen(deps, { instanceId: fromInstanceId, botId: fromBotId });
  const storeId = (await sender.harness.snapshot(collaborationStore, BACKGROUND_CONTEXT))?.storeId;

  if (!storeId) {
    return null;
  }

  const binding = await open.harness.snapshot(collaborationPrivateBinding, `${botToolKey({ instanceId: fromInstanceId, botId: fromBotId })}:${storeId}`, BACKGROUND_CONTEXT);

  return binding?.conversationId ?? null;
}

async function botTalkReadOwners(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams & { conversationId: number }): Promise<BotChat> {
  const open = await botOpen(deps, params).catch(() => {
    throw new Errors.NOT_FOUND({ resource: 'conversation', resourceId: params.conversationId });
  });

  const watch = await open.conversation.watch(BACKGROUND_CONTEXT);

  await watch.stop();

  return botChatFrame(deps, params, open, watch.value);
}
