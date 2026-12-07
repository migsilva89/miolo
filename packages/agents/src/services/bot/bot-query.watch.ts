import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botChatFrame } from './bot-chat.utils';
import { botToolKey } from './bot-tool.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotChat } from '@miolo/contracts';

export async function* botQueryWatch(deps: BotTypes.BotServiceDeps, { signal, ...params }: BotTypes.BotWatchParams): AsyncGenerator<BotChat> {
  const open = await botOpen(deps, params);
  const watch = await open.conversation.watch(BACKGROUND_CONTEXT);
  const key = botToolKey(params);
  const chatListening = new AbortController();
  const botWatchFrame = () => botChatFrame(deps, params, open, watch.value);

  signal?.addEventListener('abort', () => void watch.stop(), { once: true });

  try {
    yield await botWatchFrame();

    const frames = new ReadableStream<Promise<BotChat>>({
      start(controller) {
        let isOpen = true;

        watch.start(async () => {
          if (isOpen) {
            controller.enqueue(botWatchFrame());
          }
        });
        deps.chatEvents.addEventListener(key, () => {
          if (isOpen) {
            controller.enqueue(botWatchFrame());
          }
        }, { signal: chatListening.signal });
        void watch.closed.then(() => {
          isOpen = false;
          controller.close();
        });
      },
      cancel() {
        void watch.stop();
      },
    });

    for await (const frame of frames) {
      yield frame;
    }
  } finally {
    chatListening.abort();
    await watch.stop();
  }
}
