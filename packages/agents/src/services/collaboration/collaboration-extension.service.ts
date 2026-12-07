import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { Type } from 'typebox';
import { collaborationRead, collaborationReadParameters } from '../../types/collaboration.types';
import { botToolKey } from '../bot/bot-tool.utils';
import { collaborationActionNotify } from './collaboration-action.notify';
import { collaborationActionSend } from './collaboration-action.send';
import { collaborationDeliveryTask } from './collaboration-delivery.utils';
import { collaborationQueryBots } from './collaboration-query.bots';
import { collaborationQueryRead } from './collaboration-query.read';
import { collaborationQueryThreads } from './collaboration-query.threads';
import { COLLABORATION } from './collaboration.constants';
import type { CollaborationDeps } from '../../types/collaboration.types';

export function makeCollaborationExtensionService(deps: CollaborationDeps) {
  const delivery = collaborationDeliveryTask(deps);
  const toolDeps = { ...deps, delivery };

  const parameters = Type.Object({
    botId: Type.String({
      minLength: 1,
      maxLength: 256,
      description: 'The bot ID from bot_list.',
    }),
    message: Type.String({ minLength: 1, maxLength: 64_000 }),
    context: Type.Optional(Type.Union([Type.Literal('existing'), Type.Literal('private')], {
      description: 'private (default): a private thread with that bot the owner can open. existing: that bot\'s main chat with its owner.',
    })),
    thread: Type.Optional(Type.String({
      minLength: 1,
      maxLength: 300,
      description: 'Talk in this conversation of the bot, e.g. "t-845" or "Finance/t-845" (the part before the slash is the bot): one of your threads from bot_list or bot_threads, or any conversation id the owner gives you. Leave thread and title out to continue your latest open thread with this bot.',
    })),
    title: Type.Optional(Type.String({
      minLength: 1,
      maxLength: 80,
      description: 'Open a new thread with this short name, e.g. "Tax return 2026", only for a new topic; leave it out to continue the thread you already have with this bot.',
    })),
  }, { additionalProperties: false });

  const listBots = defineTool({
    name: 'bot_list',
    description: 'List the other bots you can message, in every space, with their IDs and your open threads with each (id, name, last use), newest first.',
    parameters: Type.Object({}, { additionalProperties: false }),
    replay: 'safe',
    execute: async (_params, api, context) => ({
      output: [{
        type: 'text',
        text: JSON.stringify(await collaborationQueryBots(deps.bots, {
          senderId: botToolKey(deps.target),
          api,
          context,
        })),
      }],
    }),
  });

  const listThreads = defineTool({
    name: 'bot_threads',
    description: 'List your open threads with other bots, newest first: id, name and last use. Give botId for every open thread with one bot. Threads unused for 7 days are archived.',
    parameters: Type.Object({
      botId: Type.Optional(Type.String({
        minLength: 1,
        maxLength: 256,
        description: 'The bot ID from bot_list.',
      })),
    }, { additionalProperties: false }),
    replay: 'safe',
    execute: async (params, api, context) => collaborationQueryThreads(toolDeps, {
      input: params,
      api,
      context,
    }),
  });

  const askBot = defineTool({
    name: 'bot_ask',
    description: 'Ask another bot something and wait for its answer. It goes to your latest open thread with that bot unless you name a thread or give a title for a new topic; when that thread is busy, it waits its turn.',
    parameters,
    replay: 'safe',
    execute: async (params, api, context) => collaborationActionSend(toolDeps, {
      input: { ...params, mode: 'ask' },
      api,
      context,
    }),
  });

  const readBot = defineTool({
    name: 'bot_read',
    description: 'Read a conversation of another bot without waking it, newest messages first: one the owner named in this chat (e.g. "Finance/t-845") or one of your own threads with that bot. Use it instead of bot_ask to see what was said there. Use the returned cursor for older pages.',
    parameters: collaborationReadParameters,
    replay: 'safe',
    execute: async (params, api, context) => collaborationQueryRead(deps, {
      input: collaborationRead.parse(params),
      api,
      context,
    }),
  });

  const messageBot = defineTool({
    name: 'bot_message',
    description: 'Send another bot work without waiting; its reply arrives later in this conversation. It goes to your latest open thread with that bot unless you name a thread or give a title for a new topic.',
    parameters,
    replay: 'safe',
    execute: async (params, api, context) => collaborationActionSend(toolDeps, {
      input: { ...params, mode: 'send' },
      api,
      context,
    }),
  });

  const notifyOwner = defineTool({
    name: 'bot_notify_owner',
    description: 'From a private chat with another bot, raise something the owner must know in your main chat.',
    parameters: Type.Object({ message: Type.String({ minLength: 1, maxLength: 8000 }) }, { additionalProperties: false }),
    replay: 'safe',
    execute: async (params, api, context) => collaborationActionNotify(toolDeps, {
      input: params,
      api,
      context,
    }),
  });

  return defineExtension({
    name: COLLABORATION.extension,
    tools: [listBots, listThreads, askBot, readBot, messageBot, notifyOwner],
    tasks: [delivery],
  });
}
