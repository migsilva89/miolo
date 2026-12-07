import { accountActionCancel } from './account-action.cancel';
import { accountActionPassword } from './account-action.password';
import { accountActionRemove } from './account-action.remove';
import { accountActionStart } from './account-action.start';
import { accountQueryAccess } from './account-query.access';
import { accountQuerySession } from './account-query.session';
import { accountConnectorSummary, accountMcpClient, accountRead, accountSummaryOf } from './account.utils';
import type * as AccountTypes from '../../types/account.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeAccountService(params: AccountTypes.AccountServiceParams) {
  const deps: AccountTypes.AccountServiceDeps = {
    ...params,
    sessions: new Map(),
    tokens: new Map(),
    renewing: new Map(),
  };

  return {
    actions: {
      start: (input: ContractsTypes.AccountStartInput) => accountActionStart(deps, input),
      cancel: (input: AccountTypes.AccountIdParams) => accountActionCancel(deps, input),
      password: async (input: ContractsTypes.AccountPasswordInput) => accountActionPassword(deps, input),
      remove: async (input: AccountTypes.AccountIdParams) => accountActionRemove(deps, input),
    },
    queries: {
      connectors: () => [...deps.connectors.values()]
        .map((connector) => accountConnectorSummary(deps, connector))
        .sort((left, right) => left.name.localeCompare(right.name)),
      list: () => accountRead(deps).map((stored) => accountSummaryOf(deps, stored)),
      mcpClient: (serverUrl: string) => [...deps.connectors.values()]
        .flatMap((connector) => connector.ways)
        .flatMap((way) => (way.kind === 'mcp' && way.url === serverUrl ? [accountMcpClient(deps, way)] : []))
        .find((client) => client !== null) ?? null,
      session: (input: AccountTypes.AccountIdParams) => accountQuerySession(deps, input),
      access: async ({ id }: AccountTypes.AccountIdParams) => {
        const running = deps.renewing.get(id) ?? accountQueryAccess(deps, { id }).finally(() => deps.renewing.delete(id));

        deps.renewing.set(id, running);

        return running;
      },
    },
  };
}

export type AccountService = ReturnType<typeof makeAccountService>;
