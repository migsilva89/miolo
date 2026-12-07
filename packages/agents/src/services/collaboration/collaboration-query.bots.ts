import { botToolKey } from '../bot/bot-tool.utils';
import { COLLABORATION, collaborationThreadLinks } from './collaboration.constants';
import { collaborationThreadIsOpen, collaborationThreadLabel } from './collaboration.utils';
import type { BotServiceDeps } from '../../types/bot.types';
import type { CollaborationBot, CollaborationBotsParams } from '../../types/collaboration.types';

export async function collaborationQueryBots(
  deps: BotServiceDeps,
  { senderId, api, context }: CollaborationBotsParams,
): Promise<CollaborationBot[]> {
  const links = await api.commit(async (tx) => Object.values((await tx.doc(collaborationThreadLinks)).links).map((link) => ({ ...link })), context);
  const now = Date.now();

  return deps.all()
    .flatMap((params) => {
      const target = deps.find(params);
      const id = botToolKey(params);

      if (!target || id === senderId) {
        return [];
      }

      const threads = links
        .filter((link) => link.recipientId === id && collaborationThreadIsOpen(link, now))
        .sort((left, right) => right.lastAt - left.lastAt)
        .slice(0, COLLABORATION.threadsShown)
        .map((link) => ({
          thread: collaborationThreadLabel(link.recipientName, link.conversationId),
          name: link.name,
          lastAt: new Date(link.lastAt).toISOString(),
        }));

      return [{ id, name: target.name, space: target.label, threads }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
