import { webSearchActionSave } from './web-search-action.save';
import { webSearchQueryState } from './web-search-query.state';
import type * as WebSearchTypes from '../../types/web-search.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeWebSearchService(deps: WebSearchTypes.WebSearchServiceParams) {
  return {
    actions: {
      save: async (input: ContractsTypes.WebSearchInput) => webSearchActionSave(deps, input),
    },
    queries: {
      state: async () => webSearchQueryState(deps),
      source: () => deps.source(),
      key: async (provider: ContractsTypes.WebSearchProvider) => deps.keys.get(provider),
    },
  };
}

export type WebSearchService = ReturnType<typeof makeWebSearchService>;
