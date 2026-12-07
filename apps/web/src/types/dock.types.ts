import type { BotSummary, DockEdge, DockSettings } from '@miolo/contracts';

export interface DockSeat {
  key: string;
  instanceId: string;
  bot: BotSummary;
  isFailed: boolean;
}

export interface DockSpring {
  x: number;
  v: number;
  to: number;
  k: number;
  c: number;
}

export interface DockPointer {
  x: number;
  y: number;
  isInside: boolean;
}

export interface DockMenuItem {
  label: string;
  onSelect: () => void;
}

export interface DockMenuSpot {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

export interface DockLook {
  edge: DockEdge;
  gain: number;
  size: number;
  isStill: boolean;
}

export interface DockMotionItem {
  node: HTMLElement;
  face: DockSpring;
  magnify: DockSpring;
  press: DockSpring;
}

export interface DockHoverParams {
  settings: DockSettings;
  isHeld: boolean;
  onPointer: (pointer: DockPointer) => void;
  onShortcut: () => void;
  onAway: () => void;
}

export interface DockMotionState {
  root: HTMLElement | null;
  isOpen: boolean | null;
  look: DockLook;
  fit: number;
  pointer: DockPointer | null;
  frame: number;
  last: number;
  timers: ReturnType<typeof setTimeout>[];
}
