import { adaptOAuthProvider, authorizeMcp, McpOAuthProvider, OAuthCallbackServer } from '@earendil-works/pi-mcp/oauth';
import { Errors } from '@miolo/errors';
import { botMcpAuthRecord, botMcpDeviceCode, botMcpDeviceToken } from '../../types/bot-mcp.types';
import type * as BotMcpTypes from '../../types/bot-mcp.types';
import type { AuthProvider } from '@earendil-works/pi-mcp';
import type { McpOAuthState } from '@earendil-works/pi-mcp/oauth';
import type { BotMcpAuthStatus } from '@miolo/contracts';
import type { z } from 'zod';

const BOT_MCP_DEVICE_INTERVAL_S = 5;

const BOT_MCP_DEVICE_SLOW_DOWN_S = 5;

const BOT_MCP_DEVICE_REQUEST_MS = 20_000;

const BOT_MCP_DEVICE_REDIRECT = 'http://127.0.0.1';

async function botMcpAuthRead(deps: BotMcpTypes.BotMcpServiceDeps, serverUrl: string) {
  const stored = await deps.credentials.get(serverUrl);

  if (!stored) {
    return null;
  }

  try {
    const parsed = botMcpAuthRecord.safeParse(JSON.parse(stored));

    return parsed.success && parsed.data.serverUrl === serverUrl ? parsed.data : null;
  } catch {
    return null;
  }
}

function botMcpAuthBind(deps: BotMcpTypes.BotMcpServiceDeps, serverUrl: string, redirectUrl: string) {
  const cached = deps.providers.get(serverUrl);

  if (cached?.redirectUrl === redirectUrl) {
    return cached.provider;
  }

  const provider = new McpOAuthProvider({
    serverUrl,
    redirectUrl,
    clientMetadata: { client_name: 'Miolo' },
    ...botMcpAuthClientId(deps.client(serverUrl)),
    store: {
      load: async () => {
        const record = await botMcpAuthRead(deps, serverUrl);

        // SAFETY: the stored record schema validates the OAuth state identity and token shape.
        return record as McpOAuthState | null ?? undefined;
      },
      save: async (state) => deps.credentials.set(serverUrl, JSON.stringify({ ...state, redirectUrl })),
    },
    onRedirect: () => undefined,
  });

  deps.providers.set(serverUrl, { redirectUrl, provider });

  return provider;
}

function botMcpAuthClientId(client: BotMcpTypes.BotMcpClient | null): { clientId?: string } {
  return client ? { clientId: client.clientId } : {};
}

class BotMcpAuthRefused extends Error {}

async function botMcpAuthDevicePost<Answer>(
  address: string,
  fields: Record<string, string>,
  schema: z.ZodType<Answer>,
  signal: AbortSignal,
): Promise<Answer | null> {
  const response = await fetch(address, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
    signal: AbortSignal.any([signal, AbortSignal.timeout(BOT_MCP_DEVICE_REQUEST_MS)]),
  });

  const parsed = schema.safeParse(await response.json());

  return parsed.success ? parsed.data : null;
}

async function botMcpAuthDevicePoll(deps: BotMcpTypes.BotMcpServiceDeps, serverUrl: string, poll: BotMcpTypes.BotMcpDevicePoll, waitMs: number): Promise<void> {
  if (Date.now() + waitMs >= poll.expiresAt) {
    throw new BotMcpAuthRefused('The code expired before it was used. Start again.');
  }

  await Bun.sleep(waitMs);
  poll.signal.throwIfAborted();

  const answer = await botMcpAuthDevicePost(poll.device.token, {
    client_id: poll.clientId,
    device_code: poll.deviceCode,
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
  }, botMcpDeviceToken, poll.signal);

  if (!answer) {
    throw new BotMcpAuthRefused('The server gave an answer Miolo could not read. Try again.');
  }

  const { access_token: accessToken, token_type: tokenType, error, interval, ...rest } = answer;

  if (accessToken) {
    await deps.credentials.set(serverUrl, JSON.stringify({
      serverUrl,
      redirectUrl: BOT_MCP_DEVICE_REDIRECT,
      clientInformation: { client_id: poll.clientId },
      tokens: { access_token: accessToken, token_type: tokenType ?? 'bearer', ...rest },
      tokensExpireAt: rest.expires_in ? Date.now() + rest.expires_in * 1000 : undefined,
    }));
    deps.sessions.delete(serverUrl);
    await deps.onAuthorized();

    return;
  }

  if (error === 'expired_token' || error === 'token_expired') {
    throw new BotMcpAuthRefused('The code expired before it was used. Start again.');
  }

  if (error === 'access_denied') {
    throw new BotMcpAuthRefused('The other side said no to this sign-in.');
  }

  if (error !== 'authorization_pending' && error !== 'slow_down') {
    throw new BotMcpAuthRefused('The server refused the sign-in. Try again.');
  }

  const slowerMs = interval ? interval * 1000 : waitMs + BOT_MCP_DEVICE_SLOW_DOWN_S * 1000;

  return botMcpAuthDevicePoll(deps, serverUrl, poll, error === 'slow_down' ? slowerMs : waitMs);
}

async function botMcpAuthDevice(
  deps: BotMcpTypes.BotMcpServiceDeps,
  serverUrl: string,
  clientId: string,
  device: BotMcpTypes.BotMcpDevice,
  signal: AbortSignal,
): Promise<void> {
  const asked = await botMcpAuthDevicePost(device.code, {
    client_id: clientId,
    scope: (device.scopes ?? []).join(' '),
  }, botMcpDeviceCode, signal);

  if (!asked) {
    throw new BotMcpAuthRefused('The server did not give a code to sign in with. Try again in a moment.');
  }

  const expiresAt = Date.now() + asked.expires_in * 1000;

  deps.sessions.set(serverUrl, {
    status: 'pending',
    abort: deps.sessions.get(serverUrl)?.abort,
    userCode: asked.user_code,
    verificationUri: asked.verification_uri,
    expiresAt,
  });
  deps.openUrl(asked.verification_uri);

  return botMcpAuthDevicePoll(deps, serverUrl, {
    clientId,
    device,
    deviceCode: asked.device_code,
    expiresAt,
    signal,
  }, (asked.interval ?? BOT_MCP_DEVICE_INTERVAL_S) * 1000);
}

export function botMcpAuthCancel(deps: BotMcpTypes.BotMcpServiceDeps, serverUrl: string): BotMcpAuthStatus {
  const session = deps.sessions.get(serverUrl);

  if (session?.status === 'pending' && session.abort) {
    session.abort.abort();
    deps.sessions.delete(serverUrl);
  }

  return { status: 'none' };
}

export async function botMcpAuthProvider(deps: BotMcpTypes.BotMcpServiceDeps, serverUrl: string): Promise<AuthProvider | undefined> {
  const record = await botMcpAuthRead(deps, serverUrl);

  return record ? adaptOAuthProvider(botMcpAuthBind(deps, serverUrl, record.redirectUrl)) : undefined;
}

export async function botMcpAuthStatus(deps: BotMcpTypes.BotMcpServiceDeps, serverUrl: string): Promise<BotMcpAuthStatus> {
  const session = deps.sessions.get(serverUrl);

  if (session) {
    return {
      status: session.status,
      error: session.error,
      reason: session.reason,
      userCode: session.userCode,
      verificationUri: session.verificationUri,
      expiresAt: session.expiresAt,
    };
  }

  const record = await botMcpAuthRead(deps, serverUrl);

  return { status: record?.tokens ? 'authorized' : 'none' };
}

export function botMcpAuthStart(deps: BotMcpTypes.BotMcpServiceDeps, serverUrl: string): BotMcpAuthStatus {
  if (deps.sessions.get(serverUrl)?.status === 'pending') {
    throw new Errors.CONFLICT({ internal: 'MCP sign-in is already running.' });
  }

  const client = deps.client(serverUrl);
  const abort = new AbortController();

  deps.sessions.set(serverUrl, client?.device ? { status: 'pending', abort } : { status: 'pending' });
  void (async () => {
    await deps.credentials.set(serverUrl, null);
    deps.providers.delete(serverUrl);

    if (client?.device) {
      await botMcpAuthDevice(deps, serverUrl, client.clientId, client.device, abort.signal);

      return;
    }

    const callback = await OAuthCallbackServer.listen({ timeoutMs: 10 * 60_000 });

    try {
      let authorizationUrl: URL | undefined;

      const provider = new McpOAuthProvider({
        serverUrl,
        redirectUrl: callback.redirectUrl,
        clientMetadata: { client_name: 'Miolo' },
        ...botMcpAuthClientId(client),
        store: {
          load: async () => {
            const record = await botMcpAuthRead(deps, serverUrl);

            // SAFETY: the stored record schema validates the OAuth state identity and token shape.
            return record as McpOAuthState | null ?? undefined;
          },
          save: async (state) => deps.credentials.set(serverUrl, JSON.stringify({ ...state, redirectUrl: callback.redirectUrl })),
        },
        onRedirect: (url) => {
          authorizationUrl = url;
        },
      });

      deps.providers.set(serverUrl, { redirectUrl: callback.redirectUrl, provider });
      const signal = AbortSignal.timeout(30_000);
      const started = await authorizeMcp(provider, { serverUrl, signal });

      if (started === 'REDIRECT') {
        if (!authorizationUrl) {
          throw new Errors.CONFLICT({ internal: 'MCP server did not provide an authorization URL.' });
        }

        const waiting = callback.waitForCallback(await provider.state());

        deps.openUrl(authorizationUrl.href);
        const { code, iss } = await waiting;

        const completed = await authorizeMcp(provider, {
          serverUrl,
          authorizationCode: code,
          iss,
          signal: AbortSignal.timeout(30_000),
        });

        if (completed !== 'AUTHORIZED') {
          throw new Errors.CONFLICT({ internal: 'MCP authorization did not complete.' });
        }
      }

      deps.sessions.delete(serverUrl);
      await deps.onAuthorized();
    } finally {
      await callback.close();
    }
  })().catch((error: unknown) => {
    if (abort.signal.aborted) {
      return;
    }

    deps.sessions.set(serverUrl, {
      status: 'failed',
      error: error instanceof Error ? error.message : 'MCP sign-in failed.',
      reason: error instanceof BotMcpAuthRefused ? error.message : undefined,
    });
  });

  return { status: 'pending' };
}
