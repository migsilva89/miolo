import { z } from 'zod';
import type { BotToolReply } from '@miolo/agents';
import type * as ContractsTypes from '@miolo/contracts';

export interface MediaBot {
  id: string;
  name: string;
}

export interface MediaServiceDeps {
  dirOf: (instanceId: string) => string | undefined;
  botsOf: (instanceId: string) => MediaBot[];
  saveDir: () => string;
  showFile: (path: string) => void;
}

export interface MediaFound {
  file: ContractsTypes.MediaFile;
  path: string;
  folder: string;
  record: string;
}

export interface MediaToolSpace {
  instanceId: string;
  label: string;
  prefix: string;
}

export interface MediaToolsParams {
  dir: string;
  spaces: MediaToolSpace[];
}

export const mediaNoInput = z.object({}).strict();
export const mediaGetInput = z.object({ fileId: z.uuid() }).strict();

export type MediaToolRun<Input> = (input: Input) => BotToolReply;
