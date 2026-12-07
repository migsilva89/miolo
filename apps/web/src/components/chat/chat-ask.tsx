import { PanelQuestion } from '../panel/panel-question';
import { PanelSecret } from '../panel/panel-secret';
import { ChatAccount } from './chat-account';
import { ChatTakeover } from './chat-takeover';
import { ChatTool } from './chat-tool';
import type { BotQuestion } from '@miolo/contracts';

interface ChatAskProps {
  question: BotQuestion;
  isOnRow: boolean;
  onAnswer: (answer: 'yes' | 'always' | 'no') => void;
  onReply: (choices: string[], other: string | null) => void;
  onSecret: (value: string | null, scope: 'space' | 'bot') => Promise<void>;
  onAccount: (accountId: string | null) => Promise<void>;
  onBrowserTab?: (tabId: string) => void;
}

export function ChatAsk({ question, isOnRow, onAnswer, onReply, onSecret, onAccount, onBrowserTab }: ChatAskProps) {
  if (question.secret) {
    return <PanelSecret question={question} onAnswer={onSecret} />;
  }

  if (question.account) {
    return <ChatAccount question={question} onAnswer={onAccount} />;
  }

  if (question.kind === 'takeover') {
    return (
      <ChatTakeover
        question={question}
        onContinue={() => onReply(question.choices, null)}
        onOpen={onBrowserTab}
      />
    );
  }

  if (question.kind === 'question') {
    return <PanelQuestion question={question} onAnswer={onReply} />;
  }

  if (question.kind === 'approval' && !isOnRow) {
    return (
      <ChatTool
        isNew
        approval={{ text: question.text, canAlways: question.canAlways, onAnswer }}
        tool={{ id: `question-${question.id}`, name: 'permission_needed', input: '', status: 'running', output: null }}
      />
    );
  }

  return null;
}
