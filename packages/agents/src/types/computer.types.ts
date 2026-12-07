import { z } from 'zod';
import type { Extension, JsonObject } from '@earendil-works/pi-durable';
import type { McpClient, Tool } from '@earendil-works/pi-mcp';
import type { Subprocess } from 'bun';

export const computerPermissions = z.looseObject({
  accessibility: z.boolean().optional(),
  screen_recording: z.boolean().optional(),
}).catch({});

export interface ComputerDriver {
  serve: Subprocess<'pipe', 'ignore', 'pipe'>;
  client: McpClient;
  tools: Tool[];
}

export type ComputerReady = { kind: 'ready'; driver: ComputerDriver } | { kind: 'failed'; reason: string };

export interface ComputerState {
  driver: ComputerDriver | null;
  starting: Promise<ComputerReady> | null;
  failure: string | null;
}

export interface ComputerDeps {
  driver: ComputerDriver;
}

export interface ComputerBotTools {
  extensions: Extension[];
  readOnly: string[];
  questions: [string, (args: JsonObject) => string][];
  prompt: string;
}
