import { providerAbort, providerSessionFind, providerSweep } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';

export function providerActionCancel(deps: ProviderTypes.ProviderServiceDeps, { id }: ProviderTypes.ProviderSessionParams): void {
  providerSweep(deps);
  providerAbort(providerSessionFind(deps, id));
}
