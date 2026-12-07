import { z } from 'zod';
import type { InstanceRunning } from './instance.types';
import type { NoteBrainNote } from './note.types';
import type { BotTarget } from '@miolo/agents';
import type * as ContractsTypes from '@miolo/contracts';

export type BrainRoutines = (bot: ContractsTypes.RoutineBot) => Promise<Pick<ContractsTypes.Routine, 'id' | 'name' | 'prompt'>[]>;

export interface BrainServiceDeps {
  running: () => InstanceRunning[];
  routines: BrainRoutines;
  look: () => ContractsTypes.BrainLook;
  notes: () => NoteBrainNote[];
  current: { graph: ContractsTypes.BrainGraph; key: string; texts: Map<string, string> };
  frames: EventTarget;
}

export interface BrainWatchParams {
  signal?: AbortSignal;
}

export type BrainFrameEvent = CustomEvent<ContractsTypes.BrainGraph>;

export interface BrainRead {
  graph: Omit<ContractsTypes.BrainGraph, 'look'>;
  texts: Map<string, string>;
}

export interface BrainKept {
  points: ContractsTypes.BrainPoint[];
  texts: Map<string, string>;
}

export const brainPathInput = z.object({ path: z.string().trim().min(1).describe('A path inside your files folder, such as report.md or drafts/plan.md') });

export const brainWriteInput = brainPathInput.extend({ text: z.string().describe('The whole text of the file') });

export const brainSearchInput = z.object({
  query: z.string().trim().min(1).describe('Words to look for'),
  group: z.string().trim().min(1).optional().describe('Only this group, as shown after each result (a bot, a space or a notes area)'),
});

export const brainReadInput = z.object({ id: z.string().min(1).describe('The id of a point, as brain_search returns it') });

export const brainNoInput = z.object({});

export type BrainToolRun<Args> = (args: Args) => Promise<string>;

export type BrainToolArgs = Parameters<BotTarget['tools'][number]['run']>[0];
