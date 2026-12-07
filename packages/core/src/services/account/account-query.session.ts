import { Errors } from '@miolo/errors';
import type * as AccountTypes from '../../types/account.types';
import type { AccountSession } from '@miolo/contracts';

export function accountQuerySession(deps: AccountTypes.AccountServiceDeps, { id }: AccountTypes.AccountIdParams): AccountSession {
  const record = deps.sessions.get(id);

  if (!record) {
    throw new Errors.NOT_FOUND({ resource: 'sign-in', resourceId: id });
  }

  return record.session;
}
