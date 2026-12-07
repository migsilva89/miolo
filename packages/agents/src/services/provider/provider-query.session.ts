import { providerSessionFind, providerSessionView } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';
import type { ProviderSession } from '@miolo/contracts';

export function providerQuerySession(deps: ProviderTypes.ProviderServiceDeps, { id }: ProviderTypes.ProviderSessionParams): ProviderSession {
  return providerSessionView(providerSessionFind(deps, id));
}
