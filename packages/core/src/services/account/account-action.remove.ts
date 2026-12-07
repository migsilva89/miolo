import { Errors } from '@miolo/errors';
import { accountRead, accountSecret, accountWrite } from './account.utils';
import type * as AccountTypes from '../../types/account.types';

export async function accountActionRemove(deps: AccountTypes.AccountServiceDeps, { id }: AccountTypes.AccountIdParams): Promise<void> {
  const list = accountRead(deps);

  if (!list.some((stored) => stored.id === id)) {
    throw new Errors.NOT_FOUND({ resource: 'account', resourceId: id });
  }

  await deps.secrets.actions.set({ ...accountSecret(id), value: null });
  deps.tokens.delete(id);
  accountWrite(deps, list.filter((stored) => stored.id !== id));
  await deps.onRemoved(id);
}
