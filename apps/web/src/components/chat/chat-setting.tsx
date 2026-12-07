import { ArrowUpRight, Settings } from 'lucide-react';
import { chatSettingOutput } from '../../types/chat.types';
import styles from './chat-setting.module.css';
import type { BotSettingPage, BotToolCall } from '@miolo/contracts';

interface ChatSettingProps {
  tool: BotToolCall;
  botName: string;
  onOpen?: (page: BotSettingPage) => void;
}

export function ChatSetting({ tool, botName, onOpen }: ChatSettingProps) {
  if (tool.status !== 'done' || tool.name !== 'settings_link' || tool.output === null) {
    return null;
  }

  const parsed = chatSettingOutput.safeParse(tool.output);

  if (!parsed.success) {
    return null;
  }

  const link = parsed.data;

  return (
    <button
      className={styles.card}
      disabled={!onOpen}
      type="button"
      onClick={() => onOpen?.(link.setting)}
    >
      <span className={styles.icon}><Settings size={15} /></span>
      <span className={styles.text}>
        <strong>{link.title}</strong>
        <span>{onOpen ? `${botName} · Settings › ${link.title}` : 'Open the space window to change it'}</span>
      </span>
      {onOpen ? <ArrowUpRight size={15} /> : null}
    </button>
  );
}
