import { Errors } from '@miolo/errors';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { moduleDefinition, moduleParts, moduleSettingsJson, moduleToolOutput } from '../../types/module.types';
import { moduleBuild, moduleBuildEvaluate } from './module-build.utils';
import { moduleProcessStart } from './module-process.utils';
import { ModuleToolLate } from './module-tool-late.utils';
import { MODULE_CALL_MS, MODULE_SERVICE_PARTS, MODULE_TOOL_MS } from './module.constants';
import type * as ModuleTypes from '../../types/module.types';
import type { CardChange } from '@miolo/contracts';
import type { ModuleTool, ModuleToolResult } from '@miolo/module-kit';
import type { z } from 'zod';

const MODULE_VIEWS: ModuleTypes.ModuleView[] = ['card', 'board', 'peek', 'results'];

export function moduleFile(dir: string, part: string): string | undefined {
  return ['ts', 'tsx', 'js'].map((extension) => join(dir, `${part}.${extension}`)).find((file) => existsSync(file));
}

function moduleFilesOf(dir: string, parts: ModuleTypes.ModulePart[]): ModuleTypes.ModuleFiles {
  return parts.flatMap((part) => {
    const file = moduleFile(dir, part);

    return file ? [{ part, file }] : [];
  });
}

function moduleFileMap(files: ModuleTypes.ModuleFiles): Partial<Record<string, string>> {
  return Object.fromEntries(files.map(({ part, file }) => [part, file]));
}

function moduleIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
}

export async function moduleLoad(
  dir: string,
  deps: ModuleTypes.ModuleServiceDeps,
  next: ModuleTypes.ModuleProcessParams['next'] = async () => undefined,
): Promise<ModuleTypes.ModuleLoaded | undefined> {
  const definitionFile = moduleFile(dir, 'module');

  if (!definitionFile) {
    return undefined;
  }

  const service = moduleFilesOf(dir, MODULE_SERVICE_PARTS);
  const views = moduleFilesOf(dir, MODULE_VIEWS);

  const built = await moduleBuild({
    dir,
    id: moduleBuildId(dir),
    buildDir: deps.buildDir,
    depsDir: join(deps.depsDir, moduleBuildId(dir)),
    shippedDir: deps.shippedDir,
    hostDir: deps.hostDir,
    stamp: deps.stamp,
    service: { ...moduleFileMap(service), definition: definitionFile },
    views: moduleFileMap(views),
  });

  const parts = new Set([...service, ...views].map(({ part }) => part));

  if (deps.isCustom(dir)) {
    return moduleProcessStart({
      bundle: built.service,
      dir,
      view: built.view,
      parts,
      workerCommand: deps.workerCommand,
      secret: deps.secret,
      logs: deps.logs,
      onBroken: (reason) => deps.onBroken(dir, reason),
      onToolLate: deps.onToolLate,
      next,
    });
  }

  return moduleGuarded({
    ...moduleChecked(await moduleBuildEvaluate(built.service)),
    dir,
    parts,
    view: built.view,
  }, deps.onToolLate);
}

export function moduleChecked(exports: ModuleTypes.ModuleServiceExports): ModuleTypes.ModuleChecked {
  const { definition, ...parts } = exports;
  const checked = moduleDefinition.safeParse(definition);

  if (!checked.success) {
    throw new Errors.INTERNAL_ERROR({ internal: `Invalid module.ts: ${moduleIssues(checked.error)}` });
  }

  const checkedParts = moduleParts.safeParse(parts);

  if (!checkedParts.success) {
    throw new Errors.INTERNAL_ERROR({ internal: `Invalid ${moduleIssues(checkedParts.error)}` });
  }

  return { ...parts, definition: checked.data };
}

function moduleTimed<Args extends ModuleTypes.ModuleCallArgs, Result>(
  call: (...args: Args) => Result | Promise<Result>,
  ms: number,
  late: NoInfer<Result>,
): (...args: Args) => Promise<Result> {
  return async (...args) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const silent = new Promise<Result>((answer) => {
      timer = setTimeout(() => answer(late), ms);
    });

    try {
      return await Promise.race([Promise.resolve(call(...args)), silent]);
    } finally {
      clearTimeout(timer);
    }
  };
}

function moduleLate(name: string, ms: number): string {
  return `${name} gave no answer in ${ms / 1000} seconds`;
}

function moduleToolTimed(tool: ModuleTool, onToolLate: (instanceId: string) => void): ModuleTool['run'] {
  return async (input, context) => {
    const work = Promise.resolve(tool.run(input, context));
    let timer: ReturnType<typeof setTimeout> | undefined;

    const silent = new Promise<never>((_answer, fail) => {
      timer = setTimeout(() => {
        const settled = work.then(() => Date.now(), () => Date.now());

        if (tool.writes === true || tool.changes === true) {
          void settled.then(() => onToolLate(context.instanceId));
        }
        fail(new ModuleToolLate(tool.name, settled));
      }, MODULE_TOOL_MS);
    });

    try {
      return await Promise.race([work, silent]);
    } finally {
      clearTimeout(timer);
    }
  };
}

function moduleSignInGuarded(signin: ModuleTypes.ModuleSignInPart): ModuleTypes.ModuleSignInPart {
  const failed = { status: 'failed', reason: moduleLate('sign-in', MODULE_CALL_MS) } as const;
  const flow = signin.deviceFlow;

  return {
    ...signin,
    found: moduleTimed(async (context) => signin.found(context), MODULE_CALL_MS, null),
    account: moduleTimed(async (context, secret) => signin.account(context, secret), MODULE_CALL_MS, null),
    deviceFlow: flow && {
      start: moduleTimed(async (context) => flow.start(context), MODULE_CALL_MS, failed),
      poll: moduleTimed(async (context, deviceCode) => flow.poll(context, deviceCode), MODULE_CALL_MS, failed),
    },
  };
}

function moduleGuarded(loaded: ModuleTypes.ModuleLoaded, onToolLate: (instanceId: string) => void): ModuleTypes.ModuleLoaded {
  const { state, notes, data, choices, tools, signin } = loaded;

  return {
    ...loaded,
    state: state && moduleTimed(state, MODULE_CALL_MS, { level: 'broken', reason: moduleLate('Its state', MODULE_CALL_MS) }),
    notes: notes && moduleTimed(notes, MODULE_CALL_MS, []),
    data: data && moduleTimed(data, MODULE_CALL_MS, null),
    choices: choices && moduleTimed(choices, MODULE_CALL_MS, []),
    tools: tools?.map((tool) => ({
      ...tool,
      run: moduleToolTimed(tool, onToolLate),
    })),
    signin: signin && moduleSignInGuarded(signin),
  };
}

export function moduleSettingsSchema(settings: ModuleTypes.ModuleSettings | undefined): ModuleTypes.ModuleSettingsJson {
  return moduleSettingsJson.parse(settings?.toJSONSchema({ io: 'input' }) ?? { type: 'object', properties: {} });
}

export function moduleRoot(root: string): string {
  return resolve(root === '~' || root.startsWith('~/') || root.startsWith('~\\') ? join(homedir(), root.slice(1)) : root);
}

export function moduleDirs(root: string): string[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .map((entry) => join(root, entry.name))
    .filter((dir) => statSync(dir, { throwIfNoEntry: false })?.isDirectory() === true);
}

export function moduleToolText(moduleId: string, result: string | ModuleToolResult) {
  const { text, result: drawn, changes } = moduleToolOutput.parse(result);

  return { text: drawn ? JSON.stringify({ result: { module: moduleId, kind: drawn.kind, data: drawn.data }, text }) : text, changes };
}

export function moduleToolPlain(result: string | ModuleToolResult): { text: string; data?: z.core.util.JSONType; changes: CardChange[] } {
  const { text, result: drawn, changes } = moduleToolOutput.parse(result);

  return drawn ? { text, data: drawn.data, changes } : { text, changes };
}

export function moduleBuildId(dir: string): string {
  return `${basename(dir).toLowerCase().replace(/[^a-z0-9-]/gu, '-')}-${createHash('sha256').update(dir).digest('hex').slice(0, 6)}`;
}
