import type { useBotShared } from '../hooks/use-bot-shared';
import type { BOT_INHERIT, BotSkillEntry, MemoryLearning } from '@miolo/contracts';
import type { ReactNode } from 'react';

export interface PanelBotPickItem {
  id: string;
  title: string;
  note: string;
  extra?: ReactNode;
}

export type PanelBotInherit = (typeof BOT_INHERIT)[number];

export type PanelBotView = 'face' | 'model' | 'backup' | 'instructions' | 'memories' | 'skills' | 'spaces' | 'routines' | 'todos' | 'activity' | 'keys' | 'files' | 'usage' | 'permissions' | 'advanced' | 'servers';

export type PanelBotShared = ReturnType<typeof useBotShared>;

export interface PanelBotCounts {
  memories: number | null;
  routines: number | null;
  todos: number | null;
  files: number | null;
  skills: BotSkillEntry[] | null;
  learning: MemoryLearning | null;
}

export type PanelBotSkillFilter = 'all' | 'local' | 'active';

export interface PanelBotSkillDraft {
  path: string | null;
  name: string;
  description: string;
  instructions: string;
}

export interface PanelAttachmentTarget {
  instanceId: string;
  botId: string;
  conversationId?: number;
  attachmentId: string;
}
