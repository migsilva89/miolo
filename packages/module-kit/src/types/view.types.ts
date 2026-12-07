import type { CardData, CardState, SettingsValues } from '@miolo/contracts';
import type { ComponentType } from 'react';

export interface ViewCardProps {
  instanceId: string;
  label: string;
  state: CardState;
  onOpen: () => void;
}

export type ViewRunResult = { status: 'done'; text: string; data?: CardData } | { status: 'failed'; reason: string } | { status: 'cancelled' };

export interface ViewAskOptions {
  bot?: string;
}

export interface ViewBoardProps {
  instanceId: string;
  label: string;
  state: CardState;
  settings: SettingsValues;
  data: CardData;
  changedAt: number | null;
  ask: (text: string, options?: ViewAskOptions) => void;
  run: (tool: string, input?: Record<string, string | number | boolean>) => Promise<ViewRunResult>;
  open: (url: string, options?: { isExternal?: boolean }) => void;
}

export interface ViewPeekProps {
  instanceId: string;
  label: string;
  state: CardState;
  settings: SettingsValues;
  data: CardData;
  changedAt: number | null;
  onOpen: () => void;
}

export interface ViewResultProps {
  data: CardData;
}

export interface ViewResult {
  schema: { safeParse: (data: CardData) => { success: boolean } };
  component: ComponentType<ViewResultProps>;
}

export interface ViewModule {
  card?: ComponentType<ViewCardProps>;
  board?: ComponentType<ViewBoardProps>;
  peek?: ComponentType<ViewPeekProps>;
  results?: Partial<Record<string, ViewResult>>;
}

export type ViewRegistry = Partial<Record<string, ViewModule>>;
