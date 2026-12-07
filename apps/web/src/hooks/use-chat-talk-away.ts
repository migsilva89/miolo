import { useState } from 'react';
import type { BotTalk } from '@miolo/contracts';

export function useChatTalkAway(asked: BotTalk[]) {
  const [unseen, setUnseen] = useState<ReadonlySet<string>>(new Set());

  const talkSeen = (id: string, isSeen: boolean) => setUnseen((was) => {
    if (was.has(id) === !isSeen) {
      return was;
    }

    const next = new Set(was);

    if (isSeen) {
      next.delete(id);
    } else {
      next.add(id);
    }

    return next;
  });

  return {
    talkAway: asked.find((talk) => talk.state === 'answering' && unseen.has(talk.deliveryId)),
    talkSeen,
  };
}
