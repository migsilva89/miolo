import { botToolKey } from '../bot/bot-tool.utils';
import { COLLABORATION } from './collaboration.constants';
import { collaborationBot } from './collaboration.utils';
import type { BotServiceDeps } from '../../types/bot.types';
import type { CollaborationRecipientParams } from '../../types/collaboration.types';

export function collaborationQueryRecipient(deps: BotServiceDeps, { senderId, recipientId, hops }: CollaborationRecipientParams) {
  const sender = collaborationBot(deps, senderId);
  const recipient = deps.all().some((bot) => botToolKey(bot) === recipientId) ? collaborationBot(deps, recipientId) : null;

  if (senderId === recipientId) {
    return { refusal: 'A bot cannot message itself.' } as const;
  }

  if (hops >= COLLABORATION.maxHops) {
    return { refusal: `This request already passed through ${COLLABORATION.maxHops} bots and cannot be forwarded again.` } as const;
  }

  if (!recipient) {
    return { refusal: `No bot ${recipientId}; use bot_list for the IDs.` } as const;
  }

  if (!recipient.target.on || !(recipient.target.model ?? recipient.target.fallback)) {
    return { refusal: `${recipient.target.name} is turned off or has no model.` } as const;
  }

  return {
    refusal: null,
    sender: { id: senderId, name: sender.target.name },
    recipient: { id: recipientId, name: recipient.target.name, params: recipient.params },
    maxPending: COLLABORATION.maxPending,
    maxHops: COLLABORATION.maxHops,
  } as const;
}
