import { z } from 'zod';

const botPluginFunction = z.instanceof(Function);
const botPluginName = z.string().trim().min(1);
const botPluginObject = z.object({}).loose();

export const botPluginDefinition = z.object({
  name: botPluginName,
  tools: z.array(z.object({
    name: botPluginName,
    description: z.string(),
    parameters: botPluginObject,
    execute: botPluginFunction,
    prepareArguments: botPluginFunction.optional(),
    replay: z.enum(['safe', 'unsafe']).optional(),
    executionMode: z.enum(['parallel', 'sequential']).optional(),
    structuredOutputSchema: botPluginObject.optional(),
    callers: z.array(z.enum(['model', 'tools'])).optional(),
    deferred: z.literal(true).optional(),
    outputLimits: z.object({
      maxBytes: z.number().optional(),
      maxLines: z.number().optional(),
      retain: z.enum(['head', 'tail']).optional(),
    }).optional(),
  })).optional(),
  sections: z.array(z.object({
    key: z.string(),
    render: botPluginFunction,
    tag: z.boolean().optional(),
  })).optional(),
  hooks: z.array(z.object({
    task: botPluginName,
    handlers: z.record(z.string(), botPluginFunction.optional()),
  })).optional(),
  wraps: z.array(z.union([
    z.object({ tool: botPluginName, wrap: botPluginFunction }),
    z.object({ section: botPluginName, wrap: botPluginFunction }),
  ])).optional(),
  tasks: z.array(z.object({
    definition: z.object({
      name: botPluginName,
      version: z.number(),
      initial: botPluginFunction,
      phases: z.record(z.string(), botPluginFunction),
      abort: botPluginFunction,
      migrate: botPluginFunction.optional(),
      hooks: botPluginObject.optional(),
    }),
  })).optional(),
});
