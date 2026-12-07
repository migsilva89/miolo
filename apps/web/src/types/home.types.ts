import { z } from 'zod';
import type { BotOverviewBot, BotSummary, Routine } from '@miolo/contracts';

export type HomeBotsTab = 'bots' | 'today';

export interface HomeBotsRow extends BotOverviewBot {
  bot: BotSummary;
  space: string;
}

export interface HomeBotsRoutine {
  routine: Routine;
  owner: HomeBotsRow;
}

export interface HomeBotsRows {
  bots: HomeBotsRow[];
  routines: HomeBotsRoutine[];
}

export interface HomeBotBubble {
  kind: 'ask' | 'done';
  text: string;
}

export interface HomeTalkParts {
  path: SVGPathElement | null;
  gradient: SVGLinearGradientElement | null;
  from: HTMLButtonElement | null;
  to: HTMLButtonElement | null;
}

export const homeMiniSize = z.object({ width: z.number().positive(), height: z.number().positive() });

export type HomeMiniSize = z.infer<typeof homeMiniSize>;
