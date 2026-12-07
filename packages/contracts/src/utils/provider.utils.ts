import type { ProviderModel } from '../types/provider.types';

export function providerModelNewest(models: ProviderModel[], provider: string, prefix: string): ProviderModel | null {
  const named = models.filter((model) => model.provider === provider && model.id.startsWith(prefix) && !/-\d{8}$/u.test(model.id));

  return named.reduce<ProviderModel | null>((top, model) => (top && top.id.localeCompare(model.id, 'en', { numeric: true }) > 0 ? top : model), null);
}
