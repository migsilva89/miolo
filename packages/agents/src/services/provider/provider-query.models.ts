import type * as ProviderTypes from '../../types/provider.types';
import type { ProviderModel } from '@miolo/contracts';

export function providerQueryModels({ models: { runtime } }: ProviderTypes.ProviderServiceDeps): ProviderModel[] {
  return runtime.getModels()
    .filter((model) => runtime.hasConfiguredAuth(model.provider))
    .map((model) => ({ provider: model.provider, id: model.id, name: model.name, contextWindow: model.contextWindow || null }));
}
