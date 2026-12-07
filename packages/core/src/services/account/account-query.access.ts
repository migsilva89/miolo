import { ACCOUNT_RENEW_EARLY_MS } from './account.constants';
import { accountNeedsYou, accountOAuth, accountRead, accountSecret, accountToken } from './account.utils';
import type * as AccountTypes from '../../types/account.types';
import type { InstanceAccount } from '@miolo/module-kit';

export async function accountQueryAccess(deps: AccountTypes.AccountServiceDeps, { id }: AccountTypes.AccountIdParams): Promise<InstanceAccount | null> {
  const stored = accountRead(deps).find((candidate) => candidate.id === id);
  const connector = stored ? deps.connectors.get(stored.connector) : undefined;

  if (!stored || !connector || stored.state === 'needs-you') {
    return null;
  }

  const secret = await deps.secrets.queries.get(accountSecret(id));

  if (!secret) {
    accountNeedsYou(deps, { id, reason: 'Its sign-in is missing from the system store; connect it again.' });

    return null;
  }

  if (stored.way === 'app-password') {
    return { account: stored.account, kind: 'app-password', secret };
  }

  const cached = deps.tokens.get(id);

  if (cached && cached.until - ACCOUNT_RENEW_EARLY_MS > Date.now()) {
    return { account: stored.account, kind: 'oauth', secret: cached.value };
  }

  const oauth = accountOAuth(deps, connector);

  if (!oauth) {
    return null;
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: secret,
    client_id: oauth.clientId,
  });

  const renewed = await accountToken(oauth.way.token, body).catch(() => null);

  if (!renewed) {
    return null;
  }

  if (!renewed.ok) {
    if (renewed.error === 'invalid_grant') {
      accountNeedsYou(deps, { id, reason: `${connector.name} ended this sign-in; connect ${stored.account} again.` });
    }

    return null;
  }

  const { access_token: access, refresh_token: refresh, expires_in: expires } = renewed.answer;

  if (refresh && refresh !== secret) {
    await deps.secrets.actions.set({ ...accountSecret(id), value: refresh });
  }

  deps.tokens.set(id, { value: access, until: Date.now() + (expires ?? 3600) * 1000 });

  return { account: stored.account, kind: 'oauth', secret: access };
}
