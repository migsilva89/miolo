import { accountEnd } from './account.utils';
import type * as AccountTypes from '../../types/account.types';

export function accountActionCancel(deps: AccountTypes.AccountServiceDeps, { id }: AccountTypes.AccountIdParams): void {
  const record = deps.sessions.get(id);

  if (record) {
    accountEnd(record, { status: 'cancelled', reason: 'Sign-in cancelled.' });
  }
}
