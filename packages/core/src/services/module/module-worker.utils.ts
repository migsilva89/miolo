import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { moduleProcessContext, moduleProcessRead, moduleProcessRequest } from '../../types/module-process.types';
import { moduleBuildEvaluate } from './module-build.utils';
import { moduleProcessJson, moduleProcessJsonObject } from './module-process.utils';
import { moduleChecked } from './module.utils';
import type * as ModuleProcessTypes from '../../types/module-process.types';
import type * as ModuleTypes from '../../types/module.types';
import type { InstanceAccount, InstanceContext } from '@miolo/module-kit';

function moduleWorkerSend(message: ModuleProcessTypes.ModuleProcessMessage): void {
  process.send?.(message);
}

async function moduleWorkerInvoke(module: ModuleTypes.ModuleChecked, request: ModuleProcessTypes.ModuleProcessInvoke, context: InstanceContext) {
  const { call, name, input } = request;
  const text = moduleProcessContext.shape.label;

  if (call === 'state') {
    return module.state?.(context, moduleProcessRead.parse(input));
  }

  if (call === 'data') {
    return module.data?.(context, moduleProcessRead.parse(input));
  }

  if (call === 'notes') {
    return module.notes?.(context);
  }

  if (call === 'choices') {
    return module.choices?.(context, text.parse(input));
  }

  if (call === 'tool' || call === 'ask') {
    const tool = module.tools?.find((candidate) => candidate.name === name);

    if (!tool) {
      throw new Errors.NOT_FOUND({ resource: 'tool', resourceId: name ?? '' });
    }

    return call === 'ask' ? tool.ask?.(tool.input.parse(input ?? {})) ?? null : tool.run(tool.input.parse(input ?? {}), context);
  }

  const { signin } = module;

  if (call === 'events.check') {
    return module.events?.check(context, text.nullable().parse(input ?? null));
  }

  if (call === 'signin.found') {
    return signin?.found(context);
  }

  if (call === 'signin.account') {
    return signin?.account(context, text.parse(input));
  }

  if (call === 'signin.start') {
    return signin?.deviceFlow?.start(context);
  }

  return signin?.deviceFlow?.poll(context, text.parse(input));
}

async function moduleWorkerAnswer(module: ModuleTypes.ModuleChecked, request: ModuleProcessTypes.ModuleProcessInvoke, context: InstanceContext): Promise<void> {
  try {
    moduleWorkerSend({
      type: 'result',
      requestId: request.requestId,
      output: moduleProcessJson(await moduleWorkerInvoke(module, request, context) ?? null),
    });
  } catch (error) {
    moduleWorkerSend({
      type: 'error',
      requestId: request.requestId,
      error: error instanceof Errors.INTERNAL_ERROR ? error.internal : String(error),
    });
  }
}

export async function moduleWorkerRun(bundle: string): Promise<void> {
  const module = moduleChecked(await moduleBuildEvaluate(bundle));
  const secrets = new Map<string, (value: string | null) => void>();
  const accounts = new Map<string, (value: InstanceAccount | null) => void>();
  const answering = new Set<Promise<void>>();

  const moduleWorkerContext = (request: ModuleProcessTypes.ModuleProcessInvoke): InstanceContext => ({
    ...request.context,
    secret: async (key) => new Promise((resolve) => {
      const requestId = randomUUID();

      secrets.set(requestId, resolve);
      moduleWorkerSend({
        type: 'secret',
        requestId,
        instanceId: request.context.instanceId,
        key,
      });
    }),
    account: async (id) => new Promise((resolve) => {
      const requestId = randomUUID();

      accounts.set(requestId, resolve);
      moduleWorkerSend({
        type: 'account',
        requestId,
        instanceId: request.context.instanceId,
        id,
      });
    }),
  });

  process.on('disconnect', () => process.exit(0));
  process.on('message', (raw) => {
    const parsed = moduleProcessRequest.safeParse(raw);

    if (!parsed.success) {
      return;
    }

    const request = parsed.data;

    if (request.type === 'shutdown') {
      void Promise.allSettled(answering).then(() => process.exit(0));

      return;
    }

    if (request.type === 'ping') {
      moduleWorkerSend({ type: 'pong', requestId: request.requestId });

      return;
    }

    if (request.type === 'account.value') {
      accounts.get(request.requestId)?.(request.value);
      accounts.delete(request.requestId);

      return;
    }

    if (request.type === 'secret.value') {
      secrets.get(request.requestId)?.(request.value);
      secrets.delete(request.requestId);

      return;
    }

    const answer = moduleWorkerAnswer(module, request, moduleWorkerContext(request));

    answering.add(answer);
    void answer.finally(() => answering.delete(answer));
  });

  const { definition, settings, tools, signin, bots, events } = module;

  moduleWorkerSend({
    type: 'ready',
    definition: moduleProcessJson(definition),
    settings: settings ? moduleProcessJsonObject(settings.toJSONSchema({ io: 'input' })) : null,
    tools: (tools ?? []).map((tool) => ({
      name: tool.name,
      description: tool.description,
      input: moduleProcessJsonObject(tool.input.toJSONSchema({ io: 'input' })),
      writes: tool.writes ?? false,
      changes: tool.changes ?? false,
      isBoardOnly: tool.isBoardOnly ?? false,
      hasAsk: tool.ask !== undefined,
    })),
    signin: signin ? { name: signin.name, hasDeviceFlow: signin.deviceFlow !== null } : null,
    bots: moduleProcessJson(bots ?? null),
    events: events ? { kinds: events.kinds } : null,
  });
}
