import { artifactBoardItem, artifactSummary, artifactVersionList } from '@miolo/contracts';
import { z } from 'zod';
import type { BotTarget } from '@miolo/agents';
import type * as ContractsTypes from '@miolo/contracts';

export interface ArtifactServiceDeps {
  dirOf: (instanceId: string) => string | undefined;
  saveDir: () => string;
  showFile: (path: string) => void;
}

export interface ArtifactSizeParams {
  instanceId: string;
  by: string;
}

export interface ArtifactRecord {
  id: string;
  title: string;
  emoji: string;
  kind: ContractsTypes.ArtifactSummary['kind'];
  version: number;
  createdAt: number;
  updatedAt: number;
  createdBy: string;
  updatedBy: string;
  versions: ContractsTypes.ArtifactVersion[];
}

export interface ArtifactChange {
  instanceId: string;
  artifactId: string;
  version: number;
  by: string;
  title?: string;
  emoji?: string;
  spec?: ContractsTypes.ArtifactBotSpec | ContractsTypes.ArtifactSpec;
  board?: ContractsTypes.ArtifactBoardChanges;
  state?: ContractsTypes.ArtifactState;
}

export interface ArtifactCreate extends ContractsTypes.ArtifactCreateFields {
  instanceId: string;
  by: string;
}

export interface ArtifactToolSpace {
  instanceId: string;
  label: string;
  prefix: string;
}

export interface ArtifactToolsParams {
  name: string;
  spaces: ArtifactToolSpace[];
}

export const artifactBoardItemsSpec = z.object({ items: z.array(artifactBoardItem) });

export const artifactNoInput = z.object({}).strict();
export const artifactGetFields = z.object({ artifactId: z.uuid(), version: z.number().int().positive().optional() }).strict();

export type ArtifactToolResult =
  | ContractsTypes.ArtifactSummary
  | ContractsTypes.ArtifactSummary[]
  | ContractsTypes.Artifact
  | ArtifactBoardRead
  | ArtifactBlockCatalog;

export type ArtifactBlockCatalog = Record<string, { description: string; props: object }>;

export type ArtifactBoardRead = Omit<ContractsTypes.Artifact, 'spec'> & { spec: { items: ArtifactBoardSeenItem[] } };

export type ArtifactToolRun<Input> = (input: Input) => ArtifactToolResult;

export type ArtifactToolSee<Input> = (input: Input) => Promise<ArtifactPictureSeen[]>;

export type ArtifactToolArgs = Parameters<BotTarget['tools'][number]['run']>[0];

export interface ArtifactBoardSeenItem {
  id: string;
  type: string;
  text?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  colour?: string;
  from?: string;
  to?: string;
}

export interface ArtifactPictureSeen {
  data: string;
  mimeType: string;
}

export type ArtifactBlocksSpec = Extract<ContractsTypes.ArtifactSpec, { root: string }>;

export type ArtifactBoardSpec = Extract<ContractsTypes.ArtifactSpec, { whiteboard: ContractsTypes.ArtifactBoard }>;

export const artifactRecordFile = z.string().transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The artifact record is not JSON' });

    return z.NEVER;
  }
}).pipe(artifactSummary.extend({ versions: artifactVersionList }));
