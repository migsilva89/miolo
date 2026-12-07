import { use } from 'react';
import { ChatBotsContext } from './chat-bots-context';
import { ChatTalk } from './chat-talk';
import type { BotMessageTalk } from '@miolo/contracts';

interface ChatTalkEntryProps {
  talk: BotMessageTalk;
  at: number;
}

export function ChatTalkEntry({ talk, at }: ChatTalkEntryProps) {
  const bots = use(ChatBotsContext);

  return (
    <ChatTalk
      isAsked
      note={{
        self: bots.get(`${talk.to.instanceId}/${talk.to.botId}`),
        asked: talk.asked,
        isAnswered: talk.answer !== null,
        at,
      }}
      other={bots.get(`${talk.from.instanceId}/${talk.from.botId}`)}
      otherName={talk.from.name}
      selfName={talk.to.name}
      target={{ instanceId: talk.to.instanceId, botId: talk.to.botId, conversationId: talk.conversationId }}
      thread={talk.threadName === null ? null : { id: talk.conversationId, name: talk.threadName }}
    />
  );
}
