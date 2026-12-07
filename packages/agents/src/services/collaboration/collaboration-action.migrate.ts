import { COLLABORATION, collaborationPrivateContext, collaborationThreadLinks, collaborationThreads } from './collaboration.constants';
import { collaborationEarlierName, collaborationTidy } from './collaboration.utils';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export async function collaborationActionMigrate(tx: PiDurableTypes.Tx, cursor?: PiDurableTypes.Cursor): Promise<void> {
  const doc = await tx.doc(collaborationThreads);
  const links = await tx.doc(collaborationThreadLinks);

  if (doc.migrated) {
    if (!doc.tidied) {
      collaborationTidy(Object.values(doc.threads).map((thread) => ({ thread, group: thread.senderId })), Date.now());
      doc.tidied = true;
    }

    if (!links.tidied) {
      collaborationTidy(Object.values(links.links).map((thread) => ({ thread, group: thread.recipientId })), Date.now());
      links.tidied = true;
    }

    return;
  }

  const page = await tx.scanConversations({}, COLLABORATION.migrateBatch, cursor);
  const known = new Set(Object.keys(doc.threads));

  const contexts = await Promise.all(page.items.map(async ({ id }) => ({ id, context: await tx.doc(collaborationPrivateContext, id) })));

  for (const { id, context } of contexts) {
    if (context.senderId !== null && !known.has(String(id))) {
      const createdAt = context.createdAt ?? Date.now();
      const senderName = context.senderName ?? context.senderId;

      doc.threads[String(id)] = {
        senderId: context.senderId,
        senderName,
        name: collaborationEarlierName(senderName),
        createdAt,
        lastAt: createdAt,
        archivedAt: null,
        requestId: null,
      };
    }
  }

  if (page.next) {
    await collaborationActionMigrate(tx, page.next);

    return;
  }

  doc.migrated = true;
  await collaborationActionMigrate(tx);
}
