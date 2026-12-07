import { Errors, errorsReason } from '@miolo/errors';
import { ACCOUNT_CHECK_MS } from './account.constants';
import { accountConnector, accountPassword, accountSave, accountSecret } from './account.utils';
import type * as AccountTypes from '../../types/account.types';
import type { AccountPasswordInput, AccountPasswordResult } from '@miolo/contracts';

export async function accountActionPassword(deps: AccountTypes.AccountServiceDeps, input: AccountPasswordInput): Promise<AccountPasswordResult> {
  const connector = accountConnector(deps, input.connector);
  const way = accountPassword(connector);

  if (!way) {
    throw new Errors.VALIDATION_ERROR({ fields: { connector: { message: `${connector.name} takes no app password` } } });
  }

  const secret = input.secret.replace(/\s+/gu, '');
  const late = `${connector.name} did not answer in ${ACCOUNT_CHECK_MS / 1000} seconds; check the internet connection and try again.`;

  const problem = await Promise.race([
    way.check(input.account, secret).catch((error: unknown) => errorsReason(error)),
    Bun.sleep(ACCOUNT_CHECK_MS).then(() => late),
  ]);

  if (problem !== null) {
    return { accountId: null, problem };
  }

  const saved = accountSave(deps, {
    connector: connector.id,
    way: 'app-password',
    account: input.account,
    scopes: way.scopes,
  });

  await deps.secrets.actions.set({ ...accountSecret(saved.id), value: secret });

  return { accountId: saved.id, problem: null };
}
