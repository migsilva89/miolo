import { ChatMarkdown } from './chat-markdown';
import styles from './chat.module.css';
import { chatEmptyHint, chatSpaceBuilderGreeting } from './chat.utils';
import type { BotSummary } from '@miolo/contracts';

interface ChatEmptyProps {
  bot: BotSummary;
}

export function ChatEmpty({ bot }: ChatEmptyProps) {
  if (bot.on && bot.managesSpaces) {
    return (
      <div className={styles.greeting}>
        <ChatMarkdown text={chatSpaceBuilderGreeting(bot.name)} />
      </div>
    );
  }

  return <p className={styles.empty}>{chatEmptyHint(bot)}</p>;
}
