import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { moduleProcessAccount, moduleProcessAsk, moduleProcessChoices, moduleProcessContext, moduleProcessEventCheck, moduleProcessFound, moduleProcessJsonRecord, moduleProcessJsonValue, moduleProcessMessage, moduleProcessNotes, moduleProcessPoll, moduleProcessSignInStart, moduleProcessState, moduleProcessText, moduleProcessZod } from '../../types/module-process.types';
import { moduleDefinition, moduleParts, moduleSettingsJson } from '../../types/module.types';
import { ModuleToolLate } from './module-tool-late.utils';
import { MODULE_CALL_MS, MODULE_LOG_LINES, MODULE_PING_MS, MODULE_START_MS, MODULE_TOOL_MS } from './module.constants';
import type * as ModuleProcessTypes from '../../types/module-process.types';
import type * as ModuleTypes from '../../types/module.types';
import type { InstanceContext, ModuleTool } from '@miolo/module-kit';
import type { Subprocess } from 'bun';
import type { z } from 'zod';

const moduleProcessCalls = new WeakMap<ModuleTypes.ModuleLoaded, { call: ModuleTypes.ModuleProxyParams['call']; accounts: Map<string, InstanceContext['account']> }>();

async function moduleProcessLines(stream: ReadableStream<Uint8Array>, logs: string[]): Promise<void> {
  const decoder = new TextDecoder();
  let rest = '';

  for await (const chunk of stream) {
    const lines = `${rest}${decoder.decode(chunk, { stream: true })}`.split(/\r?\n/u);

    rest = lines.pop() ?? '';
    logs.push(...lines);
    logs.splice(0, Math.max(0, logs.length - MODULE_LOG_LINES));
  }
}

function moduleProcessContextOf({ instanceId, label, settings, dataDir }: InstanceContext): ModuleProcessTypes.ModuleProcessInvoke['context'] {
  return moduleProcessContext.parse({
    instanceId,
    label,
    settings,
    dataDir,
  });
}

export async function moduleProcessStart(params: ModuleTypes.ModuleProcessParams): Promise<ModuleTypes.ModuleLoaded> {
  const { bundle, dir, view, parts, workerCommand, secret, onBroken, onToolLate, next } = params;
  const logs = params.logs.get(dir) ?? [];

  const pending = new Map<string, { resolve: (output: z.core.util.JSONType | undefined) => void; reject: (reason: Error) => void }>();

  const pongs = new Map<string, () => void>();
  const instances = new Set<string>();
  const accounts = new Map<string, InstanceContext['account']>();

  const status = {
    id: '',
    isStopping: false,
    ready: Promise.withResolvers<ModuleProcessTypes.ModuleProcessReady>(),
    secretKeys: new Set<string>(),
  };

  params.logs.set(dir, logs);

  const child: Subprocess<'ignore', 'pipe', 'pipe'> = Bun.spawn([...workerCommand, bundle], {
    cwd: dir,
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
    windowsHide: true,
    serialization: 'json',
    ipc: (raw) => {
      const message = moduleProcessMessage.safeParse(raw);

      if (!message.success) {
        return;
      }

      const { data } = message;

      if (data.type === 'ready') {
        status.ready.resolve(data);
      } else if (data.type === 'result') {
        pending.get(data.requestId)?.resolve(data.output);
        pending.delete(data.requestId);
      } else if (data.type === 'error') {
        pending.get(data.requestId)?.reject(new Errors.INTERNAL_ERROR({ internal: data.error }));
        pending.delete(data.requestId);
      } else if (data.type === 'secret') {
        const isOwn = instances.has(data.instanceId) && status.secretKeys.has(data.key);

        if (!isOwn) {
          logs.push(`Miolo refused the secret "${data.key}" of ${data.instanceId}: a module gets only its own spaces' secrets`);
        }

        void (isOwn ? secret(data.instanceId, data.key) : Promise.resolve(null)).then((value) => child.send({
          type: 'secret.value',
          requestId: data.requestId,
          value,
        }));
      } else if (data.type === 'account') {
        const account = accounts.get(data.instanceId);

        void (account ? account(data.id).catch(() => null) : Promise.resolve(null)).then((value) => child.send({
          type: 'account.value',
          requestId: data.requestId,
          value,
        }));
      } else if (data.type === 'pong') {
        pongs.get(data.requestId)?.();
        pongs.delete(data.requestId);
      } else {
        status.ready.reject(new Errors.INTERNAL_ERROR({ internal: data.error }));
      }
    },
  });

  void moduleProcessLines(child.stdout, logs);
  void moduleProcessLines(child.stderr, logs);

  const moduleProcessStop = (reason: string) => {
    for (const request of pending.values()) {
      request.reject(new Errors.INTERNAL_ERROR({ internal: reason }));
    }

    pending.clear();
    status.ready.reject(new Errors.INTERNAL_ERROR({ internal: reason }));

    if (status.isStopping) {
      return;
    }

    status.isStopping = true;
    child.kill('SIGKILL');
    onBroken(reason);
  };

  void child.exited.then((code) => moduleProcessStop(`its process stopped (exit code ${code})`));

  const moduleProcessPing = async (): Promise<boolean> => {
    const requestId = randomUUID();

    const pong = new Promise<boolean>((resolve) => {
      pongs.set(requestId, () => resolve(true));
      setTimeout(() => resolve(false), MODULE_PING_MS);
    });

    child.send({ type: 'ping', requestId });

    return pong;
  };

  const moduleProcessCall = async (invoke: Omit<ModuleProcessTypes.ModuleProcessInvoke, 'type' | 'requestId'>, isChange = false): Promise<z.core.util.JSONType | undefined> => {
    const requestId = randomUUID();
    const isTool = invoke.call === 'tool';
    const ms = isTool ? MODULE_TOOL_MS : MODULE_CALL_MS;

    if (status.isStopping || child.exitCode !== null) {
      const successor = await next(status.id);
      const successorProcess = successor ? moduleProcessCalls.get(successor) : undefined;

      if (!successorProcess || successorProcess.call === moduleProcessCall) {
        throw new Errors.INTERNAL_ERROR({ internal: `${invoke.call} reached a module process that is stopping` });
      }

      const account = accounts.get(invoke.context.instanceId);

      if (account && !successorProcess.accounts.has(invoke.context.instanceId)) {
        successorProcess.accounts.set(invoke.context.instanceId, account);
      }

      return successorProcess.call(invoke, isChange);
    }

    const answer = new Promise<z.core.util.JSONType | undefined>((resolve, reject) => {
      pending.set(requestId, { resolve, reject });
    });

    let timer: ReturnType<typeof setTimeout> | undefined;

    const late = new Promise<never>((_resolve, fail) => {
      timer = setTimeout(() => {
        if (isTool) {
          const settled = new Promise<number>((done) => {
            const moduleProcessLateEnd = () => {
              done(Date.now());

              if (isChange) {
                onToolLate(invoke.context.instanceId);
              }
            };

            pending.set(requestId, { resolve: moduleProcessLateEnd, reject: moduleProcessLateEnd });
          });

          fail(new ModuleToolLate(invoke.name ?? 'the tool', settled));

          return;
        }

        void moduleProcessPing().then((isAlive) => {
          if (!isAlive) {
            moduleProcessStop(`it stopped answering (${invoke.call} gave no answer in ${ms / 1000} seconds, nor to a check)`);

            return;
          }

          pending.get(requestId)?.reject(new Errors.INTERNAL_ERROR({ internal: `${invoke.call} gave no answer in ${ms / 1000} seconds` }));
          pending.delete(requestId);
        });
      }, ms);
    });

    instances.add(invoke.context.instanceId);
    child.send({
      type: 'invoke',
      requestId,
      ...invoke,
    });

    try {
      return await Promise.race([answer, late]);
    } finally {
      clearTimeout(timer);
    }
  };

  const startTimer = setTimeout(() => moduleProcessStop(`it did not start in ${MODULE_START_MS / 1000} seconds`), MODULE_START_MS);
  const ready = await status.ready.promise.finally(() => clearTimeout(startTimer));
  const { properties = {} } = moduleSettingsJson.parse(ready.settings ?? {});

  status.secretKeys = new Set(Object.entries(properties).flatMap(([key, field]) => (field.secret === true ? [key] : [])));

  const loaded = moduleProcessProxy({
    ready,
    dir,
    view,
    parts,
    call: moduleProcessCall,
    onContext: (instance) => accounts.set(instance.instanceId, instance.account),
  });

  status.id = loaded.definition.id;

  const started: ModuleTypes.ModuleLoaded = {
    ...loaded,
    stop: async () => {
      if (!status.isStopping && child.exitCode === null) {
        status.isStopping = true;
        child.send({ type: 'shutdown' });
      }

      status.isStopping = true;

      const timer = setTimeout(() => child.kill('SIGKILL'), MODULE_PING_MS);

      await child.exited;
      clearTimeout(timer);
    },
  };

  moduleProcessCalls.set(started, { call: moduleProcessCall, accounts });

  return started;
}

function moduleProcessProxy({ ready, dir, view, parts, call, onContext }: ModuleTypes.ModuleProxyParams): ModuleTypes.ModuleLoaded {
  const definition = moduleDefinition.parse(ready.definition);

  const moduleProcessContextSeen = (instance: InstanceContext) => {
    onContext(instance);

    return moduleProcessContextOf(instance);
  };

  const loaded: ModuleTypes.ModuleLoaded = {
    definition,
    dir,
    view,
    parts,
    settings: ready.settings ? moduleProcessZod.parse(ready.settings) : undefined,
    state: parts.has('state') ? async (instance, options) => moduleProcessState.parse(await call({
      call: 'state',
      input: { isFresh: options.isFresh },
      context: moduleProcessContextSeen(instance),
    })) : undefined,
    notes: async (instance) => moduleProcessNotes.parse(await call({ call: 'notes', context: moduleProcessContextSeen(instance) })),
    data: async (instance, options) => (await call({
      call: 'data',
      input: { isFresh: options.isFresh },
      context: moduleProcessContextSeen(instance),
    })) ?? null,
    choices: async (instance, key) => moduleProcessChoices.parse(await call({
      call: 'choices',
      input: key,
      context: moduleProcessContextSeen(instance),
    })),
    tools: ready.tools.map((tool) => {
      const proxied: ModuleTool = {
        name: tool.name,
        description: tool.description,
        writes: tool.writes,
        changes: tool.changes,
        isBoardOnly: tool.isBoardOnly,
        input: moduleProcessZod.parse(tool.input),
        run: async (input, instance) => moduleProcessText.parse(await call({
          call: 'tool',
          name: tool.name,
          input: moduleProcessContext.shape.settings.parse(input),
          context: moduleProcessContextSeen(instance),
        }, tool.writes || tool.changes)),
      };

      if (tool.hasAsk) {
        proxied.ask = async (input) => moduleProcessAsk.parse(await call({
          call: 'ask',
          name: tool.name,
          input: moduleProcessContext.shape.settings.parse(input),
          context: { instanceId: '', label: '', settings: {}, dataDir: '' },
        }));
      }

      return proxied;
    }),
    signin: ready.signin ? {
      name: ready.signin.name,
      deviceFlow: ready.signin.hasDeviceFlow ? {
        start: async (instance) => moduleProcessSignInStart.parse(await call({ call: 'signin.start', context: moduleProcessContextSeen(instance) })),
        poll: async (instance, deviceCode) => moduleProcessPoll.parse(await call({
          call: 'signin.poll',
          input: deviceCode,
          context: moduleProcessContextSeen(instance),
        })),
      } : null,
      found: async (instance) => moduleProcessFound.parse(await call({ call: 'signin.found', context: moduleProcessContextSeen(instance) })),
      account: async (instance, secret) => moduleProcessAccount.parse(await call({
        call: 'signin.account',
        input: secret,
        context: moduleProcessContextSeen(instance),
      })),
    } : undefined,
  };

  return {
    ...loaded,
    bots: ready.bots ? moduleParts.shape.bots.parse(ready.bots) : undefined,
    events: ready.events ? {
      kinds: ready.events.kinds,
      check: async (instance, since) => moduleProcessEventCheck.parse(await call({
        call: 'events.check',
        input: since,
        context: moduleProcessContextSeen(instance),
      })),
    } : undefined,
  };
}

export function moduleProcessJson(value: object | string | number | boolean | null): z.core.util.JSONType {
  return moduleProcessJsonValue.parse(JSON.parse(JSON.stringify(value)));
}

export function moduleProcessJsonObject(value: object): Record<string, z.core.util.JSONType> {
  return moduleProcessJsonRecord.parse(JSON.parse(JSON.stringify(value)));
}
