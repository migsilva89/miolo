import { getAgentDir, ModelRuntime } from '@earendil-works/pi-coding-agent';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PROVIDER, PROVIDER_OAUTH_MOVED } from '../provider/provider.constants';
import type { ModelLogins } from '../../types/model.types';

function modelLoginsPiPath(): string {
  return join(getAgentDir(), PROVIDER.piCredentialsFile);
}

export function modelLoginsHasPi(): boolean {
  return existsSync(modelLoginsPiPath());
}

export async function modelLoginsOpenPi(logins: ModelLogins): Promise<void> {
  logins.pi ??= modelLoginsHasPi() ? await ModelRuntime.create({ authPath: modelLoginsPiPath(), modelsPath: logins.modelsPath }) : null;
}

export function modelLoginsActive(logins: ModelLogins): ModelRuntime {
  return logins.usesPi() && logins.pi ? logins.pi : logins.own;
}

function modelLoginsProvider(runtime: ModelRuntime, provider: string): string {
  const moved = PROVIDER_OAUTH_MOVED.get(provider);

  return moved && runtime.isUsingOAuth(provider) ? moved : provider;
}

export function modelLoginsRuntime(logins: ModelLogins): ModelRuntime {
  // SAFETY: every property read is forwarded to the chosen ModelRuntime, with its methods bound to it.
  return new Proxy({} as ModelRuntime, {
    get: (_target, property: keyof ModelRuntime) => {
      const current = modelLoginsActive(logins);

      if (property === 'getModel') {
        return (provider: string, id: string) => current.getModel(modelLoginsProvider(current, provider), id);
      }

      if (property === 'hasConfiguredAuth') {
        return (provider: string) => current.hasConfiguredAuth(modelLoginsProvider(current, provider));
      }

      const value = current[property];

      return value instanceof Function ? value.bind(current) : value;
    },
  });
}
