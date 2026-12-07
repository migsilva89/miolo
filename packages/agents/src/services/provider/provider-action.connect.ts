import { CredentialSynchronizationError } from '@earendil-works/pi-coding-agent';
import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { PROVIDER } from './provider.constants';
import { providerDeviceId, providerFinish, providerPromptView, providerPruneFinished, providerPushEvent, providerSessionView, providerSweep } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';
import type { AuthPrompt } from '@earendil-works/pi-ai';
import type { ProviderConnectInput, ProviderSession } from '@miolo/contracts';

export function providerActionConnect(deps: ProviderTypes.ProviderServiceDeps, { providerId, authType, isBrowserOnly }: ProviderConnectInput): ProviderSession {
  providerSweep(deps);
  providerPruneFinished(deps);

  const { runtime } = deps.models;
  const provider = runtime.getProvider(providerId);

  if (!provider) {
    throw new Errors.NOT_FOUND({ resource: 'provider', resourceId: providerId });
  }

  const method = authType === 'oauth' ? provider.auth.oauth : provider.auth.apiKey;

  if (method?.login === undefined) {
    throw new Errors.VALIDATION_ERROR({ fields: { authType: { message: `${provider.name} cannot be connected this way.` } } });
  }

  const pending = [...deps.sessions.values()].filter((session) => session.status === 'pending');

  if (pending.some((session) => session.providerId === providerId) || pending.length >= PROVIDER.maxSessions) {
    throw new Errors.CONFLICT({ internal: `A sign-in to ${providerId} is already running` });
  }

  const abort = new AbortController();

  const session: ProviderTypes.ProviderLoginRecord = {
    id: randomUUID(),
    providerId,
    authType,
    status: 'pending',
    expiresAt: Date.now() + PROVIDER.sessionTimeoutMs,
    abort,
    events: [],
    done: Promise.resolve(),
  };

  const providerWaitForPrompt = async (prompt: AuthPrompt) => {
    session.abort.signal.throwIfAborted();
    prompt.signal?.throwIfAborted();

    if (isBrowserOnly === true && prompt.type === 'select' && prompt.options.some((option) => option.id === PROVIDER.browserMethod)) {
      return PROVIDER.browserMethod;
    }

    const promptId = randomUUID();

    return new Promise<string>((resolve, reject) => {
      const providerSettle = (settle: ProviderTypes.ProviderSettle) => {
        session.abort.signal.removeEventListener('abort', providerOnAbort);
        prompt.signal?.removeEventListener('abort', providerOnAbort);

        if (session.pending?.promptId === promptId) {
          session.pending = undefined;
          session.prompt = undefined;
        }

        settle();
      };

      const providerOnAbort = () => providerSettle(() => reject(new Errors.CONFLICT({ internal: 'Sign-in cancelled' })));

      session.prompt = providerPromptView(promptId, prompt);
      session.pending = {
        promptId,
        resolve: (answer) => providerSettle(() => resolve(answer)),
        reject: (error) => providerSettle(() => reject(error)),
      };

      session.abort.signal.addEventListener('abort', providerOnAbort, { once: true });
      prompt.signal?.addEventListener('abort', providerOnAbort, { once: true });
    });
  };

  session.timeout = setTimeout(() => {
    providerFinish(session, 'cancelled');
    deps.sessions.delete(session.id);
  }, PROVIDER.sessionTimeoutMs);

  session.done = runtime.login(providerId, authType, {
    signal: abort.signal,
    prompt: providerWaitForPrompt,
    notify: (event) => {
      providerPushEvent(session, event);

      if (event.type === 'auth_url') {
        deps.openUrl(event.url);
      }
    },
  }, {
    agentName: PROVIDER.agentName,
    getDeviceId: () => providerDeviceId(deps.dataDir),
  }).then(() => {
    providerFinish(session, 'completed');
  }).catch((error: unknown) => {
    if (error instanceof CredentialSynchronizationError) {
      providerFinish(session, 'completed');
    } else if (session.status === 'pending' && abort.signal.aborted) {
      providerFinish(session, 'cancelled');
    } else if (session.status === 'pending') {
      session.error = error instanceof Error ? error.message : 'The sign-in failed.';
      providerFinish(session, 'failed');
    }
  });

  deps.sessions.set(session.id, session);

  return providerSessionView(session);
}
