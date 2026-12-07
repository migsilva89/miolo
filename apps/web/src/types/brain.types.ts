import type { Note } from '../components/brain/hub/BrainScene';
import type { BrainGraph } from '@miolo/contracts';

export interface BrainStrand {
  pointId: string;
  botId: string | null;
  colour: string;
}

export interface BrainSpace {
  colour: string;
  strands: BrainStrand[];
}

export interface BrainGroup {
  name: string;
  colour: string;
  count: number;
}

export interface BrainView {
  graph: BrainGraph;
  notes: Note[];
  spaces: Partial<Record<string, BrainSpace>>;
  groups: BrainGroup[];
}

export interface BrainLit {
  instanceId: string;
  pointId: string | null;
  botId?: string;
}
