import { BOT_NO_SPACE } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { instanceAccountList, instanceAccountValues, instanceFolderValue } from '../../types/instance.types';
import { moduleRoot, moduleSettingsSchema } from '../module/module.utils';
import type * as ConfigTypes from '../../types/config.types';
import type * as InstanceTypes from '../../types/instance.types';
import type * as ModuleTypes from '../../types/module.types';
import type { InstanceAccount } from '@miolo/module-kit';

export function instanceSecretKeys(module: ModuleTypes.ModuleLoaded): string[] {
  const { properties = {} } = moduleSettingsSchema(module.settings);

  return Object.entries(properties).filter(([, property]) => property.secret === true).map(([key]) => key);
}

function instanceFilePath({ module, context }: InstanceTypes.InstanceRunning, field: string, path: string): string | null {
  const { properties = {} } = moduleSettingsSchema(module.settings);
  const folder = instanceFolderValue.safeParse(Object.entries(context.settings).find(([key]) => key === field)?.[1]);

  if (properties[field]?.folder !== true || !folder.success) {
    return null;
  }

  try {
    const root = realpathSync(moduleRoot(folder.data));
    const file = realpathSync(resolve(root, path));
    const inside = relative(root, file);

    return inside !== '' && !inside.startsWith('..') && !isAbsolute(inside) && statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

export function instanceFileOfPath(running: InstanceTypes.InstanceRunning[], pathname: string): string | null {
  let parts: string[];

  try {
    parts = pathname.split('/').slice(2).map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }

  const [instanceId = '', field = '', ...rest] = parts;
  const space = running.find(({ context }) => context.instanceId === instanceId);

  return space && rest.length > 0 ? instanceFilePath(space, field, rest.join('/')) : null;
}

export function instanceBotSecretKeys(botId: string, { secrets }: Pick<InstanceTypes.InstanceBot['values'], 'secrets'>): string[] {
  return secrets.map(({ name }) => `bot.${botId}.${name}`);
}

export function instanceSpaceSecretKeys({ modules }: Pick<InstanceTypes.InstanceServiceDeps, 'modules'>, instance: ConfigTypes.ConfigInstance): string[] {
  const module = modules.get(instance.module);

  return [
    ...(module ? instanceSecretKeys(module) : []),
    ...instance.secrets.map(({ name }) => `env.${name}`),
    ...Object.entries(instance.bots).flatMap(([botId, bot]) => instanceBotSecretKeys(botId, bot)),
  ];
}

export function instanceStoredSchema(module: ModuleTypes.ModuleLoaded): ModuleTypes.ModuleLoaded['settings'] {
  const secretKeys = instanceSecretKeys(module);

  // SAFETY: every key comes from this schema's own JSON Schema properties, so the mask only names its own fields.
  return module.settings?.omit(Object.fromEntries(secretKeys.map((key) => [key, true])) as Parameters<NonNullable<ModuleTypes.ModuleLoaded['settings']>['omit']>[0]);
}

export function instanceRefusal(
  instance: ConfigTypes.ConfigInstance,
  enabled: ConfigTypes.ConfigInstance[],
  modules: ModuleTypes.ModuleRegistry,
): string | undefined {
  const module = modules.get(instance.module);

  if (!module) {
    return `module "${instance.module}" is not installed`;
  }

  const enabledModules = new Set(enabled.map((other) => other.module));
  const missing = (module.definition.requires ?? []).filter((id) => !enabledModules.has(id));

  if (missing.length > 0) {
    return `needs ${missing.join(', ')} turned on`;
  }

  if (module.definition.single && enabled.filter((other) => other.module === instance.module).length > 1) {
    return `"${module.definition.id}" can be turned on only once`;
  }

  const settings = instanceStoredSchema(module)?.safeParse(instance.settings);

  return settings && !settings.success ? `invalid settings: ${settings.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}` : undefined;
}

export function instanceFind({ state }: Pick<InstanceTypes.InstanceServiceDeps, 'state'>, instanceId: string): ConfigTypes.ConfigInstance {
  const instance = state.config.instances.find((candidate) => candidate.id === instanceId);

  if (!instance) {
    throw new Errors.NOT_FOUND({ resource: 'instance', resourceId: instanceId });
  }

  return instance;
}

export function instanceSave(deps: InstanceTypes.InstanceServiceDeps, config: ConfigTypes.Config): void {
  deps.configs.actions.write(config);
  deps.state.config = config;
}

export function instanceBotDir(dataDir: string, botId: string): string {
  return join(dataDir, 'bots', botId);
}

export function instanceBotsOf({ bots }: InstanceTypes.InstanceRunning): InstanceTypes.InstanceBot[] {
  return Object.entries(bots).map(([id, values]) => ({ id, values }));
}

export function instanceNoSpace({ dataDir, secrets, state }: InstanceTypes.InstanceServiceDeps): InstanceTypes.InstanceRunning {
  return {
    module: { definition: { id: BOT_NO_SPACE, name: 'No space', version: '0.0.0' }, dir: dataDir, parts: new Set(), view: null },
    context: {
      instanceId: BOT_NO_SPACE,
      label: 'No space',
      settings: {},
      dataDir,
      secret: async (key) => secrets.queries.get({ instanceId: BOT_NO_SPACE, key }),
      account: async () => null,
    },
    bots: Object.fromEntries(Object.entries(state.config.bots).map(([botId, { place: _place, ...values }]) => [botId, values])),
  };
}

export function instanceRunningOf(deps: InstanceTypes.InstanceServiceDeps, instanceId: string): InstanceTypes.InstanceRunning | undefined {
  return instanceId === BOT_NO_SPACE ? instanceNoSpace(deps) : deps.state.running.find((candidate) => candidate.context.instanceId === instanceId);
}

export function instanceBotFind(
  deps: InstanceTypes.InstanceServiceDeps,
  { instanceId, botId }: InstanceTypes.InstanceBotParams,
): InstanceTypes.InstanceBotFound {
  const running = instanceRunningOf(deps, instanceId);
  const bot = running ? instanceBotsOf(running).find((candidate) => candidate.id === botId) : undefined;

  if (!running || !bot) {
    throw new Errors.NOT_FOUND({ resource: 'bot', resourceId: `${instanceId}/${botId}` });
  }

  return { running, bot };
}

export function instanceNoSpaceSave(
  deps: InstanceTypes.InstanceServiceDeps,
  change: (bots: ConfigTypes.Config['bots']) => ConfigTypes.Config['bots'],
): void {
  const { config } = deps.state;
  const bots = change(config.bots);
  const given = new Set(Object.entries(bots).flatMap(([botId, bot]) => bot.spaces.filter((spaceId) => !config.bots[botId]?.spaces.includes(spaceId))));

  instanceSave(deps, {
    ...config,
    bots,
    instances: config.instances.map(({ place, ...instance }) => (given.has(instance.id) || !place ? instance : { ...instance, place })),
  });
}

export function instanceAddProblem({ modules, state }: Pick<InstanceTypes.InstanceServiceDeps, 'modules' | 'state'>, moduleId: string): string | null {
  const module = modules.get(moduleId);

  if (!module) {
    return `The module "${moduleId}" is not installed on this computer.`;
  }

  if (module.definition.single && state.config.instances.some((instance) => instance.module === moduleId)) {
    return `"${module.definition.name}" can be turned on only once, and it is on here already.`;
  }

  return null;
}

function instanceFreeIn(taken: Set<string>, folder: string, base: string): string {
  const candidates = [base, ...Array.from({ length: taken.size + 1 }, (_, index) => `${base}-${index + 2}`)];

  return candidates.find((id) => !taken.has(id) && !existsSync(join(folder, id))) ?? `${base}-${Date.now()}`;
}

export function instanceFreeBotId(owner: Pick<ConfigTypes.ConfigInstance, 'bots' | 'unreadBots'>, ownerDir: string, base: string): string {
  return instanceFreeIn(new Set([...Object.keys(owner.bots), ...Object.keys(owner.unreadBots)]), join(ownerDir, 'bots'), base);
}

export function instanceFreeId({ state, dataDir }: Pick<InstanceTypes.InstanceServiceDeps, 'state' | 'dataDir'>, base: string): string {
  return instanceFreeIn(new Set(state.config.instances.map((instance) => instance.id)), join(dataDir, 'instances'), base);
}

export function instanceOwnerDir(dataDir: string, instanceId: string): string {
  return instanceId === BOT_NO_SPACE ? dataDir : join(dataDir, 'instances', instanceId);
}

export function instanceAccountIds({ module, context }: InstanceTypes.InstanceRunning): string[] {
  const { properties = {} } = moduleSettingsSchema(module.settings);
  const values = instanceAccountValues.parse(context.settings);

  return Object.entries(properties).flatMap(([key, field]) => (field.accounts ? instanceAccountList.parse(values[key]) : []));
}

export async function instanceAccount(
  deps: InstanceTypes.InstanceServiceDeps,
  { instanceId, id }: InstanceTypes.InstanceAccountParams,
): Promise<InstanceAccount | null> {
  const running = deps.state.running.find((candidate) => candidate.context.instanceId === instanceId);

  return running && instanceAccountIds(running).includes(id) ? deps.account({ id }) : null;
}
