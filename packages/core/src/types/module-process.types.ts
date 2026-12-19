import { brainTone, cardChanges, cardState } from '@miolo/contracts';
import { z } from 'zod';

const MODULE_PROCESS_CALLS = ['state', 'data', 'notes', 'choices', 'signin.found', 'signin.account', 'signin.start', 'signin.poll', 'tool', 'ask', 'events.check'] as const;

export const moduleProcessContext = z.object({
  instanceId: z.string(),
  label: z.string(),
  settings: z.record(z.string(), z.json()),
  dataDir: z.string(),
});

export const moduleProcessRead = z.object({ isFresh: z.boolean() }).default({ isFresh: false });

export const moduleProcessRequest = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('invoke'),
    requestId: z.string(),
    call: z.enum(MODULE_PROCESS_CALLS),
    name: z.string().optional(),
    input: z.json().optional(),
    context: moduleProcessContext,
  }),
  z.object({
    type: z.literal('secret.value'),
    requestId: z.string(),
    value: z.string().nullable(),
  }),
  z.object({
    type: z.literal('account.value'),
    requestId: z.string(),
    value: z.object({
      account: z.string(),
      kind: z.enum(['oauth', 'app-password']),
      secret: z.string(),
    }).nullable(),
  }),
  z.object({ type: z.literal('ping'), requestId: z.string() }),
  z.object({ type: z.literal('shutdown') }),
]);

export const moduleProcessMessage = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('ready'),
    definition: z.json(),
    settings: z.record(z.string(), z.json()).nullable(),
    tools: z.array(z.object({
      name: z.string(),
      description: z.string(),
      input: z.record(z.string(), z.json()),
      writes: z.boolean(),
      changes: z.boolean(),
      isBoardOnly: z.boolean(),
      hasAsk: z.boolean(),
    })),
    signin: z.object({ name: z.string(), hasDeviceFlow: z.boolean() }).nullable(),
    bots: z.json().nullable(),
    events: z.object({
      kinds: z.array(z.object({
        id: z.string(),
        label: z.string(),
        description: z.string(),
      })),
    }).nullable().default(null),
  }),
  z.object({
    type: z.literal('result'),
    requestId: z.string(),
    output: z.json().optional(),
  }),
  z.object({
    type: z.literal('error'),
    requestId: z.string(),
    error: z.string(),
  }),
  z.object({
    type: z.literal('secret'),
    requestId: z.string(),
    instanceId: z.string(),
    key: z.string(),
  }),
  z.object({
    type: z.literal('account'),
    requestId: z.string(),
    instanceId: z.string(),
    id: z.string(),
  }),
  z.object({ type: z.literal('pong'), requestId: z.string() }),
  z.object({ type: z.literal('fatal'), error: z.string() }),
]);

export const moduleProcessState = cardState;

export const moduleProcessAsk = z.string();

export const moduleProcessEventCheck = z.object({
  since: z.string(),
  events: z.array(z.object({
    kind: z.string(),
    key: z.string(),
    title: z.string(),
    text: z.string(),
  })),
});

export const moduleProcessText = z.union([
  z.string(),
  z.object({
    kind: z.string(),
    data: z.json(),
    text: z.string().optional(),
    changes: cardChanges.optional(),
  }),
  z.object({
    text: z.string(),
    changes: cardChanges,
  }),
]);

export const moduleProcessJsonValue = z.json();

export const moduleProcessJsonRecord = z.record(z.string(), z.json());

export const moduleProcessZod = moduleProcessJsonRecord.transform((json) => {
  const schema = z.fromJSONSchema(json);

  return schema instanceof z.ZodObject ? schema : z.object({});
});

export const moduleProcessNotes = z.array(z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  links: z.array(z.string()),
  group: z.string().optional(),
  tone: brainTone.optional().catch(undefined),
}));

export const moduleProcessChoices = z.array(z.object({ value: z.string(), label: z.string() }));

export const moduleProcessFound = z.object({ account: z.string(), secret: z.string() }).nullable();

export const moduleProcessAccount = z.string().nullable();

export const moduleProcessSignInStart = z.union([
  z.object({
    status: z.literal('started'),
    userCode: z.string(),
    verificationUri: z.string(),
    deviceCode: z.string(),
    intervalSeconds: z.number(),
    expiresInSeconds: z.number(),
  }),
  z.object({ status: z.literal('failed'), reason: z.string() }),
]);

export const moduleProcessPoll = z.union([
  z.object({ status: z.enum(['pending', 'slower']) }),
  z.object({ status: z.literal('done'), secret: z.string() }),
  z.object({ status: z.literal('failed'), reason: z.string() }),
]);

export type ModuleProcessRequest = z.infer<typeof moduleProcessRequest>;

export type ModuleProcessMessage = z.infer<typeof moduleProcessMessage>;

export type ModuleProcessReady = Extract<ModuleProcessMessage, { type: 'ready' }>;

export type ModuleProcessInvoke = Extract<ModuleProcessRequest, { type: 'invoke' }>;
