import { webSearchQueryState } from './web-search-query.state';
import { webSearchProviderRun } from './web-search.utils';
import type * as WebSearchTypes from '../../types/web-search.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function webSearchActionSave(
  deps: WebSearchTypes.WebSearchServiceParams,
  { source, key }: ContractsTypes.WebSearchInput,
): Promise<ContractsTypes.WebSearchSaveResult> {
  if (source !== 'model' && key) {
    const tried = await webSearchProviderRun(source, key, { query: 'Miolo', count: 1 });

    if (tried.kind === 'skipped') {
      return { ok: false, reason: tried.reason || 'The key did not work.', state: await webSearchQueryState(deps) };
    }

    await deps.keys.set(source, key);
  }

  deps.setSource(source);

  return { ok: true, reason: null, state: await webSearchQueryState(deps) };
}
