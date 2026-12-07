import { BOT_NO_SPACE, JUDGE_KEY, VOICE_CLOUD_PROVIDERS, WEB_SEARCH_KEYS } from '@miolo/contracts';
import { archiveActionRestorePending, makeArchiveService, systemShowFile } from '@miolo/core';
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { SERVICE_AFTER_PID, SERVICE_COPY_TICK_MS, SERVICE_JUDGE_SECRETS, SERVICE_PACKAGE, SERVICE_RESTART_MS, SERVICE_TRASH_SWEEP_MS, SERVICE_VOICE_SECRETS, SERVICE_WEB_SEARCH_SECRETS } from './service.constants';
import { servicePackage } from './types/service.types';
import type { ServiceArchiveParams } from './types/service.types';

export async function serviceArchiveRestore(dataDir: string, secrets: ServiceArchiveParams['secrets']): Promise<void> {
  await archiveActionRestorePending({
    dataDir,
    secretGet: async (target) => secrets.queries.get(target),
    secretSet: async (target, value) => secrets.actions.set({ ...target, value }),
  });
}

export async function serviceArchive({ dataDir, instances, bots, secrets }: ServiceArchiveParams) {
  const archive = makeArchiveService({
    dataDir,
    version: servicePackage.parse(await Bun.file(SERVICE_PACKAGE).json()).version,
    saveDir: () => join(homedir(), 'Downloads'),
    showFile: systemShowFile,
    space: instances.queries.find,
    modules: instances.queries.modules,
    addProblem: instances.queries.addProblem,
    adopt: instances.actions.adopt,
    plans: async (target) => bots.queries.plans(target),
    restorePlans: async (params) => bots.actions.restorePlans(params),
    isUsed: () => instances.queries.disabled().length > 0
      || instances.queries.runningWithLoose().some((running) => running.context.instanceId !== BOT_NO_SPACE || Object.keys(running.bots).length > 0),
    secretTargets: () => [
      ...instances.queries.secretTargets(),
      ...VOICE_CLOUD_PROVIDERS.map((key) => ({ instanceId: SERVICE_VOICE_SECRETS, key })),
      ...WEB_SEARCH_KEYS.map(({ provider }) => ({ instanceId: SERVICE_WEB_SEARCH_SECRETS, key: provider })),
      { instanceId: SERVICE_JUDGE_SECRETS, key: JUDGE_KEY },
    ],
    secretGet: async (target) => secrets.queries.get(target),
    secretSet: async (target, value) => secrets.actions.set({ ...target, value }),
    restart: () => {
      spawn(process.execPath, process.argv.slice(1), {
        env: { ...process.env, [SERVICE_AFTER_PID]: String(process.pid) },
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref();
      setTimeout(() => process.emit('SIGTERM'), SERVICE_RESTART_MS);
    },
  });

  archive.actions.sweep();
  void instances.actions.trashSweep();
  setInterval(() => void instances.actions.trashSweep(), SERVICE_TRASH_SWEEP_MS);
  void archive.actions.copyTick();
  setInterval(() => void archive.actions.copyTick(), SERVICE_COPY_TICK_MS);

  return archive;
}
