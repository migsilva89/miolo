import { imageCanMake } from '../image/image.utils';
import { PROVIDER_NAMES, PROVIDER_OAUTH_MOVED } from './provider.constants';
import { providerCredentialType, providerLatest, providerSessionView, providerSweep } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';
import type * as ContractsTypes from '@miolo/contracts';

export function providerQueryList(deps: ProviderTypes.ProviderServiceDeps): Omit<ContractsTypes.ProviderList, 'defaultModel' | 'backgroundModel' | 'closeMemory'> {
  providerSweep(deps);

  const { runtime } = deps.models;
  const latest = providerLatest(deps);

  return {
    providers: runtime.getProviders().map((provider) => {
      const status = runtime.getProviderAuthStatus(provider.id);
      const isOAuth = runtime.isUsingOAuth(provider.id);
      const isConnected = status.configured && !(isOAuth && PROVIDER_OAUTH_MOVED.has(provider.id));

      const authTypes: ContractsTypes.ProviderAuthType[] = [
        ...(provider.auth.oauth ? ['oauth' as const] : []),
        ...(provider.auth.apiKey?.login ? ['api_key' as const] : []),
      ];

      return {
        id: provider.id,
        name: PROVIDER_NAMES.get(provider.id) ?? provider.name,
        authTypes,
        connected: isConnected,
        credentialType: isConnected ? providerCredentialType(isOAuth) : undefined,
        source: status.source,
        pictures: imageCanMake(runtime, provider.id),
      };
    }),
    session: latest ? providerSessionView(latest) : null,
  };
}
