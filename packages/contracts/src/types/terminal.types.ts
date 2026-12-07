import { z } from 'zod';

export const terminalSize = z.object({
  cols: z.number().int().min(2).max(1000),
  rows: z.number().int().min(1).max(500),
});

export const terminalOpenInput = terminalSize.extend({ instanceId: z.string() });

export const terminalTarget = z.object({ terminalId: z.string() });

export const terminalWriteInput = terminalTarget.extend({ data: z.string().max(65_536) });

export const terminalResizeInput = terminalTarget.extend(terminalSize.shape);

export const terminalSummary = z.object({
  id: z.string(),
  instanceId: z.string(),
  title: z.string(),
  isRunning: z.boolean(),
  isBusy: z.boolean(),
  isByBot: z.boolean().default(false),
});

export const terminalList = z.array(terminalSummary);

export const terminalFrame = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('screen'), data: z.string() }),
  z.object({ kind: z.literal('output'), data: z.string() }),
  z.object({ kind: z.literal('exit'), code: z.number().nullable() }),
]);

export const terminalChangeResult = z.void();

export type TerminalOpenInput = z.infer<typeof terminalOpenInput>;

export type TerminalTarget = z.infer<typeof terminalTarget>;

export type TerminalWriteInput = z.infer<typeof terminalWriteInput>;

export type TerminalResizeInput = z.infer<typeof terminalResizeInput>;

export type TerminalSummary = z.infer<typeof terminalSummary>;

export type TerminalFrame = z.infer<typeof terminalFrame>;
