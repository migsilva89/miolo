import { botToolKey } from '../bot/bot-tool.utils';
import { COLLABORATION, collaborationThreadLinks, collaborationThreads } from './collaboration.constants';
import { collaborationBot, collaborationThreadIsOpen, collaborationThreadLabel } from './collaboration.utils';
import type { CollaborationThreadsCall, CollaborationToolDeps } from '../../types/collaboration.types';

export async function collaborationQueryThreads(deps: CollaborationToolDeps, { input, api, context }: CollaborationThreadsCall) {
  const senderId = botToolKey(deps.target);
  const threads = input.botId === undefined ? await collaborationLinked() : await collaborationWith(input.botId);

  const listed = threads
    .filter((thread) => collaborationThreadIsOpen(thread))
    .sort((left, right) => right.lastAt - left.lastAt)
    .slice(0, COLLABORATION.threadsMax)
    .map(({ archivedAt: _archived, ...thread }) => thread);

  return { output: [{ type: 'text' as const, text: JSON.stringify(listed) }] };

  async function collaborationLinked() {
    return api.commit(async (tx) => Object.values((await tx.doc(collaborationThreadLinks)).links).map((link) => ({
      thread: collaborationThreadLabel(link.recipientName, link.conversationId),
      name: link.name,
      botId: link.recipientId,
      lastAt: link.lastAt,
      archivedAt: link.archivedAt,
    })), context);
  }

  async function collaborationWith(botId: string) {
    const recipient = collaborationBot(deps.bots, botId);
    const harness = await deps.harness(recipient.params);
    const doc = await harness.snapshot(collaborationThreads, context);

    return Object.entries(doc?.threads ?? {})
      .filter(([, thread]) => thread.senderId === senderId)
      .map(([id, thread]) => ({
        thread: collaborationThreadLabel(recipient.target.name, Number(id)),
        name: thread.name,
        botId,
        lastAt: thread.lastAt,
        archivedAt: thread.archivedAt,
      }));
  }
}
