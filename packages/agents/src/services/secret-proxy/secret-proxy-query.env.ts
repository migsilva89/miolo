import { join } from 'node:path';
import { SECRET_PROXY } from './secret-proxy.constants';
import { secretProxyPlaceholder } from './secret-proxy.utils';
import type { SecretProxyEnvParams, SecretProxyServiceDeps } from '../../types/secret-proxy.types';

export function secretProxyQueryEnv({ state, folder }: SecretProxyServiceDeps, { seen }: SecretProxyEnvParams) {
  const { server } = state;

  if (!server) {
    return {};
  }

  const proxyUrl = `http://127.0.0.1:${server.port}`;
  const bundlePath = join(folder, SECRET_PROXY.bundleFile);

  return {
    ...Object.fromEntries(seen.map((secret) => [secret.name, secretProxyPlaceholder(secret.qualified)])),
    ...Object.fromEntries(SECRET_PROXY.proxyEnv.map((name) => [name, proxyUrl])),
    ...Object.fromEntries(SECRET_PROXY.noProxyEnv.map((name) => [name, SECRET_PROXY.noProxy])),
    ...Object.fromEntries(SECRET_PROXY.caEnv.map((name) => [name, bundlePath])),
  };
}
