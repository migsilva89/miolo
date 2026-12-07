import { defineDoc, defineDocFamily } from '@earendil-works/pi-durable';
import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import type * as CollaborationTypes from '../../types/collaboration.types';

export const collaborationCall = defineDoc({
  kind: 'miolo.bot-delivery-call',
  version: 1,
  scope: 'task',
  initial: (): CollaborationTypes.CollaborationCall => ({ deliveryId: null }),
  checkpointWhen: () => false,
});

export const collaborationStore = defineDoc<CollaborationTypes.CollaborationStore>({
  kind: 'miolo.bot-store',
  version: 1,
  scope: 'session',
  initial: () => ({ storeId: null }),
  checkpointWhen: () => false,
});

export const collaborationThreads = defineDoc<CollaborationTypes.CollaborationThreads>({
  kind: 'miolo.bot-threads',
  version: 1,
  scope: 'session',
  initial: () => ({ threads: {}, migrated: false, tidied: false }),
  checkpointWhen: () => false,
});

export const collaborationThreadLinks = defineDoc<CollaborationTypes.CollaborationThreadLinks>({
  kind: 'miolo.bot-thread-links',
  version: 1,
  scope: 'session',
  initial: () => ({ links: {}, tidied: false }),
  checkpointWhen: () => false,
});

export const collaborationPrivateBinding = defineDocFamily<CollaborationTypes.CollaborationPrivateBinding, null>({
  kind: 'miolo.bot-private-binding',
  version: 1,
  scope: 'session',
  family: true,
  initial: () => ({ conversationId: null }),
  checkpointWhen: () => false,
});

export const collaborationPrivateContext = defineDoc<CollaborationTypes.CollaborationPrivateContext>({
  kind: 'miolo.bot-private-context',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ senderId: null, senderName: null, createdAt: null }),
  checkpointWhen: () => false,
});

export const COLLABORATION = {
  extension: 'miolo.collaboration',
  delivery: 'miolo.bot-delivery',
  message: 'miolo.bot-message',
  reply: 'miolo.bot-reply',
  note: 'miolo.owner-note',
  talkNote: 'miolo.bot-talk-note',
  talkNoteMax: 1500,
  maxPending: 8,
  maxHops: 3,
  askMs: 15 * 60_000,
  threadsMax: 50,
  idleArchiveMs: 7 * 24 * 60 * 60_000,
  threadsShown: 3,
  migrateBatch: 200,
  readScan: 200,
  readScanMax: 2000,
} as const;

export const COLLABORATION_KINDS = new Set<string>([COLLABORATION.message, COLLABORATION.reply, COLLABORATION.note]);

export const COLLABORATION_READ_OWNER_KINDS = new Set<string>(['pi.user', ATTACHMENT_ENTRY]);

export const COLLABORATION_OPEN = ['pending', 'running', 'waiting', 'sleeping', 'completing'] as const;
