import type * as ContractsTypes from '@miolo/contracts';
import type { ComponentType } from 'react';

export interface ViewCardProps {
  instanceId: string;
  label: string;
  state: ContractsTypes.CardState;
  onOpen: () => void;
}

export type ViewRunResult =
  | { status: 'done'; text: string; data?: ContractsTypes.CardData }
  | { status: 'late'; text: string }
  | { status: 'failed'; reason: string }
  | { status: 'cancelled' };

export interface ViewRunOptions {
  expect?: ContractsTypes.CardChange[];
  onAllowed?: () => void;
}

export interface ViewAskOptions {
  bot?: string;
}

export interface ViewBoardProps {
  instanceId: string;
  label: string;
  state: ContractsTypes.CardState;
  settings: ContractsTypes.SettingsValues;
  data: ContractsTypes.CardData;
  changedAt: number | null;
  ask: (text: string, options?: ViewAskOptions) => void;
  run: (tool: string, input?: Record<string, string | number | boolean>, options?: ViewRunOptions) => Promise<ViewRunResult>;
  open: (url: string, options?: { isExternal?: boolean }) => void;
}

export interface ViewPeekProps {
  instanceId: string;
  label: string;
  state: ContractsTypes.CardState;
  settings: ContractsTypes.SettingsValues;
  data: ContractsTypes.CardData;
  changedAt: number | null;
  onOpen: () => void;
}

export interface ViewResultProps {
  data: ContractsTypes.CardData;
}

export interface ViewResult {
  schema: { safeParse: (data: ContractsTypes.CardData) => { success: boolean } };
  component: ComponentType<ViewResultProps>;
}

export interface ViewModule {
  card?: ComponentType<ViewCardProps>;
  board?: ComponentType<ViewBoardProps>;
  peek?: ComponentType<ViewPeekProps>;
  results?: Partial<Record<string, ViewResult>>;
}

export type ViewRegistry = Partial<Record<string, ViewModule>>;
