import { use } from 'react';
import { ChatBotsContext } from './chat-bots-context';
import { ChatTalk } from './chat-talk';
import { chatTalkToolTarget, chatTalkToolThread } from './chat.utils';
import type { BotToolCall } from '@miolo/contracts';

const CHAT_TALK_TOOLS = new Set(['bot_ask', 'bot_message', 'bot_read']);

interface ChatTalkToolProps {
  botName: string;
  tool: BotToolCall;
}

export function ChatTalkTool({ botName, tool }: ChatTalkToolProps) {
  const bots = use(ChatBotsContext);
  const target = CHAT_TALK_TOOLS.has(tool.name) && tool.status !== 'failed' ? chatTalkToolTarget(tool.input) : null;

  if (!target) {
    return null;
  }

  const other = bots.get(target.key);
  const otherName = other?.name ?? 'another bot';
  const thread = chatTalkToolThread(tool.output, target.thread, otherName);

  return (
    <ChatTalk
      isAsked={false}
      isRead={tool.name === 'bot_read'}
      other={other}
      otherName={otherName}
      selfName={botName}
      target={thread ? { instanceId: target.instanceId, botId: target.botId, conversationId: thread.id } : null}
      thread={thread}
    />
  );
}
