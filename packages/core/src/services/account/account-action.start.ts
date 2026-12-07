import { Errors, errorsReason } from '@miolo/errors';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ACCOUNT_SESSION_KEEP_MS, ACCOUNT_SIGN_IN_MS } from './account.constants';
import { accountConnector, accountEnd, accountOAuth, accountOfToken, accountPage, accountSave, accountSecret, accountToken } from './account.utils';
import type * as AccountTypes from '../../types/account.types';
import type { AccountSession, AccountStartInput } from '@miolo/contracts';

export function accountActionStart(deps: AccountTypes.AccountServiceDeps, input: AccountStartInput): AccountSession {
  const connector = accountConnector(deps, input.connector);
  const oauth = accountOAuth(deps, connector);

  if (!oauth) {
    throw new Errors.VALIDATION_ERROR({ fields: { connector: { message: `Signing in to ${connector.name} is not set up in this copy of Miolo` } } });
  }

  const { way, clientId } = oauth;
  const unknown = input.scopes.filter((group) => !Object.hasOwn(way.scopes, group));

  if (unknown.length > 0) {
    throw new Errors.VALIDATION_ERROR({ fields: { scopes: { message: `${connector.name} has no ${unknown.join(', ')}; it has ${Object.keys(way.scopes).join(', ')}` } } });
  }

  const scopes = [...new Set([...way.always, ...input.scopes.flatMap((group) => way.scopes[group] ?? [])])];
  const verifier = randomBytes(48).toString('base64url');
  const state = randomBytes(16).toString('hex');
  const id = randomUUID();
  const sessions: AccountTypes.AccountStartState = { redirect: '', record: null };

  const accountFinish = async (code: string): Promise<string> => {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: sessions.redirect,
      client_id: clientId,
      code_verifier: verifier,
    });

    const exchanged = await accountToken(way.token, body);

    if (!exchanged.ok) {
      throw new Errors.CONFLICT({ internal: `${connector.name} refused the sign-in: ${exchanged.reason}` });
    }

    const { refresh_token: refresh, access_token: access, expires_in: expires, id_token: idToken } = exchanged.answer;
    const account = accountOfToken(idToken, way.accountClaims);

    if (!refresh || !account) {
      throw new Errors.CONFLICT({ internal: `${connector.name} did not give a lasting sign-in with the account's address` });
    }

    const saved = accountSave(deps, {
      connector: connector.id,
      way: 'oauth',
      account,
      scopes: input.scopes,
    });

    await deps.secrets.actions.set({ ...accountSecret(saved.id), value: refresh });
    deps.tokens.set(saved.id, { value: access, until: Date.now() + (expires ?? 3600) * 1000 });

    return saved.id;
  };

  const accountAnswer = async (request: Request): Promise<Response> => {
    const { record } = sessions;
    const url = new URL(request.url);

    if (!record || url.pathname !== '/' || record.session.status !== 'pending') {
      return new Response('Not found', { status: 404 });
    }

    const code = url.searchParams.get('code');

    if (url.searchParams.get('state') !== state || !code) {
      const isDenied = url.searchParams.get('error') === 'access_denied';

      accountEnd(record, { status: isDenied ? 'cancelled' : 'failed', reason: isDenied ? 'Sign-in cancelled.' : `${connector.name} sent no sign-in code.` });

      return accountPage('The sign-in did not finish. You can close this tab and go back to Miolo.');
    }

    try {
      accountEnd(record, { status: 'done', accountId: await accountFinish(code) });

      return accountPage('Connected. You can close this tab and go back to Miolo.');
    } catch (error) {
      accountEnd(record, { status: 'failed', reason: errorsReason(error) });

      return accountPage('The sign-in failed. You can close this tab; Miolo says why.');
    }
  };

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: accountAnswer,
  });

  const serverSix = (() => {
    try {
      return Bun.serve({
        hostname: '::1',
        port: server.port,
        fetch: accountAnswer,
      });
    } catch {
      return null;
    }
  })();

  sessions.redirect = `http://localhost:${server.port}`;

  const url = new URL(way.authorize);

  url.search = new URLSearchParams({
    ...way.params,
    client_id: clientId,
    redirect_uri: sessions.redirect,
    response_type: 'code',
    scope: scopes.join(' '),
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();

  if (input.hint) {
    url.searchParams.set('login_hint', input.hint);
  }

  const timer = setTimeout(() => {
    if (sessions.record) {
      accountEnd(sessions.record, { status: 'failed', reason: 'The sign-in page was not finished in 10 minutes.' });
    }
  }, ACCOUNT_SIGN_IN_MS);

  sessions.record = {
    session: {
      id,
      url: url.href,
      status: 'pending',
      reason: null,
      accountId: null,
    },
    stop: () => {
      clearTimeout(timer);
      setTimeout(() => {
        void server.stop(true);
        void serverSix?.stop(true);
      }, 1000);
      setTimeout(() => deps.sessions.delete(id), ACCOUNT_SESSION_KEEP_MS);
    },
  };

  deps.sessions.set(id, sessions.record);
  deps.openUrl(url.href);

  return sessions.record.session;
}
