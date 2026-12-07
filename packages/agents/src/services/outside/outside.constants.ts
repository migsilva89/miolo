import { defineDoc } from '@earendil-works/pi-durable';
import type { OutsideConversationsDocument } from '../../types/outside.types';

export const OUTSIDE_CONVERSATIONS = defineDoc({
  kind: 'miolo.outside-conversations',
  version: 1,
  scope: 'session',
  initial: (): OutsideConversationsDocument => ({ chats: {} }),
  checkpointWhen: () => false,
});

export const OUTSIDE_PENDING_MAX = 8;

export const OUTSIDE_KEEP_MS = 30 * 60 * 1000;
