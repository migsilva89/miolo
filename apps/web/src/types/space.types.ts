import { artifactBoard } from '@miolo/contracts';
import { z } from 'zod';
import type { ChatTraceRange } from './chat.types';
import type * as ContractsTypes from '@miolo/contracts';
import type { ViewBoardProps, ViewRunResult } from '@miolo/module-kit';

export type SpacePane = 'board' | 'web' | 'artifacts' | 'whiteboards' | 'workflows' | 'media' | 'file' | 'bot' | 'spaces' | 'space';

export const SPACE_TABS = ['board', 'artifacts', 'web', 'whiteboards', 'workflows', 'bot'] as const;

export type SpaceTab = (typeof SPACE_TABS)[number];

export const SPACE_HEADED_PANES = new Set<SpacePane | null>(['web', 'whiteboards', 'workflows', 'artifacts', 'media', 'file']);

export const SPACE_PANE_TITLES = {
  board: 'Board',
  web: 'Web',
  artifacts: 'Media & Artifacts',
  whiteboards: 'Whiteboards',
  workflows: 'Workflows',
  media: 'Media & Artifacts',
  file: 'File',
  bot: 'Bot',
  spaces: 'Space',
  space: 'Space settings',
} satisfies Record<SpacePane, string>;

export type SpaceBotPane = 'agenda' | 'todos' | 'memory' | 'activity' | 'settings' | 'trace' | 'new';

export const SPACE_BOT_PANE_TITLES = {
  agenda: 'Routines',
  todos: 'Todos',
  memory: 'Memory',
  activity: 'Activity',
  settings: 'Settings',
  trace: 'Trace',
  new: 'New bot',
} satisfies Record<SpaceBotPane, string>;

export interface SpaceView {
  instanceId: string;
  botId: string | null;
  pane: SpacePane | null;
  panes?: SpaceTab[];
  botPane?: SpaceBotPane | null;
  isExpanded: boolean;
  isChatHidden?: boolean;
  isTerminal?: boolean;
  shownSpaceId?: string;
  artifactId?: string | null;
  fileId?: string | null;
  fileUrl?: string | null;
  entryId?: number;
  trace?: ChatTraceRange | null;
  settingsPage?: ContractsTypes.BotSettingPage | null;
}

export const spaceWindowSizes = z.record(z.string(), z.object({ width: z.number().positive(), height: z.number().positive() })).catch({});

export const spaceLast = z.record(z.string(), z.object({
  botId: z.string().nullable(),
  isChatHidden: z.boolean(),
  pane: z.enum(['board', 'web', 'artifacts', 'whiteboards', 'workflows', 'media']).nullable(),
  panes: z.array(z.enum(SPACE_TABS)).catch([]).default([]),
})).catch({});

export const spaceRecent = z.array(z.string()).max(50).catch([]);

export type SpaceNavSignKind = 'asking' | 'answered' | 'working';

export interface SpaceNavSign {
  kind: SpaceNavSignKind;
  bot: ContractsTypes.BotSummary;
}

export const SPACE_NAV_SIGN_TEXTS = {
  asking: 'asks you',
  answered: 'new answer',
  working: 'working',
} satisfies Record<SpaceNavSignKind, string>;

export const spaceNavUnfolded = z.array(z.string()).max(200).catch([]);

export const spaceSideWidth = z.number().int().min(1).nullable().catch(null);

export type SpaceSendKind = 'web' | 'whiteboards' | 'media';

export interface SpaceSendContent {
  failure: string | null;
  text: string;
  attachments: ContractsTypes.BotAttachmentUpload[];
}

export const spaceSendBoard = z.object({ whiteboard: artifactBoard });

export interface SpaceLooking {
  instance: ContractsTypes.InstanceSummary;
  width?: ContractsTypes.ModuleLookWidth;
  isFocused: boolean;
  parts: ContractsTypes.ModuleLookPart[];
}

export type SpaceViewSet = (view: SpaceView) => void;

export interface SpaceBoardPending {
  expect: ContractsTypes.CardChange[];
  x: number;
  y: number;
  at: number | null;
}

export type SpaceBoardInput = Record<string, string | number | boolean>;

export type SpaceViewChange = (change: Partial<SpaceView>) => void;

export interface SpaceBoardRunner {
  run: ViewBoardProps['run'];
  work: ViewBoardProps['run'] | null;
  pending: SpaceBoardPending[];
  calls: Map<string, Promise<ViewRunResult>>;
  listeners: Set<() => void>;
  subscribe: (listener: () => void) => () => void;
}
