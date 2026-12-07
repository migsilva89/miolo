import { WEB_SEARCH_KEYS } from '@miolo/contracts';
import type * as WebSearchTypes from '../../types/web-search.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function webSearchQueryState(deps: WebSearchTypes.WebSearchServiceParams): Promise<ContractsTypes.WebSearchState> {
  const [brave = false, tavily = false] = await Promise.all(WEB_SEARCH_KEYS.map(async ({ provider }) => await deps.keys.get(provider) !== null));

  return { source: deps.source(), keys: { brave, tavily } };
}
