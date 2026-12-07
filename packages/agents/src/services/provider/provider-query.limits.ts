import { Errors } from '@miolo/errors';
import { providerClaudeProfile, providerClaudeUsage, providerCodexToken, providerCodexUsage } from '../../types/provider.types';
import { providerLimitsClaude, providerLimitsClaudeProfile, providerLimitsCodex } from './provider-limits.utils';
import { PROVIDER_LIMITS, PROVIDER_LIMITS_BACKOFF_MAX_MS, PROVIDER_LIMITS_EVERY_MS, PROVIDER_LIMITS_IDS, PROVIDER_LIMITS_PROFILE_URL, PROVIDER_LIMITS_TIMEOUT_MS } from './provider.constants';
import type * as ProviderTypes from '../../types/provider.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function providerQueryLimits(deps: ProviderTypes.ProviderServiceDeps): Promise<ContractsTypes.ProviderLimits[]> {
  const { runtime } = deps.models;

  const providerLimitsRead = async (providerId: keyof typeof PROVIDER_LIMITS): Promise<ContractsTypes.ProviderLimits | null> => {
    const token = (await runtime.getAuth(providerId))?.auth.apiKey;

    if (!token) {
      return null;
    }

    const claims = providerId === 'openai-codex' ? providerCodexToken.safeParse(token.split('.')[1] ?? '') : null;
    const headers = new Headers({ authorization: `Bearer ${token}` });

    if (providerId === 'anthropic') {
      headers.set('anthropic-beta', 'oauth-2025-04-20');
    }

    if (claims?.success) {
      headers.set('chatgpt-account-id', claims.data['https://api.openai.com/auth'].chatgpt_account_id);
    }

    const response = await fetch(PROVIDER_LIMITS[providerId].url, { headers, signal: AbortSignal.timeout(PROVIDER_LIMITS_TIMEOUT_MS) });

    if (!response.ok) {
      throw new Errors.INTERNAL_ERROR({ internal: `${PROVIDER_LIMITS[providerId].name} usage answered ${response.status}` });
    }

    const body = await response.json();

    if (providerId === 'anthropic') {
      const usage = providerClaudeUsage.safeParse(body);
      const reading = usage.success ? providerLimitsClaude(usage.data) : null;

      const profile = await fetch(PROVIDER_LIMITS_PROFILE_URL, { headers, signal: AbortSignal.timeout(PROVIDER_LIMITS_TIMEOUT_MS) })
        .then(async (answer) => {
          const parsed = answer.ok ? providerClaudeProfile.safeParse(await answer.json()) : null;

          return parsed?.success ? providerLimitsClaudeProfile(parsed.data) : null;
        }, () => null);

      return reading && reading.windows.length > 0
        ? { providerId, name: PROVIDER_LIMITS[providerId].name, ...reading, email: profile?.email ?? null, plan: profile?.plan ?? null }
        : null;
    }

    const usage = providerCodexUsage.safeParse(body);
    const reading = usage.success ? providerLimitsCodex(usage.data) : null;

    return reading && reading.windows.length > 0
      ? { providerId, name: PROVIDER_LIMITS[providerId].name, ...reading, email: claims?.success ? claims.data['https://api.openai.com/profile'].email : null }
      : null;
  };

  const providerLimitsFresh = async (providerId: keyof typeof PROVIDER_LIMITS) => {
    const cached = deps.limits.get(providerId) ?? { value: null, next: 0, wait: PROVIDER_LIMITS_EVERY_MS, reading: null };

    if (cached.reading) {
      await cached.reading;

      return;
    }

    if (Date.now() < cached.next) {
      return;
    }

    const reading = providerLimitsRead(providerId).then(
      (value) => deps.limits.set(providerId, {
        value,
        next: Date.now() + PROVIDER_LIMITS_EVERY_MS,
        wait: PROVIDER_LIMITS_EVERY_MS,
        reading: null,
      }),
      () => deps.limits.set(providerId, {
        value: cached.value,
        next: Date.now() + cached.wait,
        wait: Math.min(cached.wait * 2, PROVIDER_LIMITS_BACKOFF_MAX_MS),
        reading: null,
      }),
    ).then(() => undefined);

    deps.limits.set(providerId, { ...cached, reading });
    await reading;
  };

  const signedIn = PROVIDER_LIMITS_IDS
    .filter((providerId) => runtime.getProviderAuthStatus(providerId).configured && runtime.isUsingOAuth(providerId));

  await Promise.all(signedIn.map(providerLimitsFresh));

  return signedIn.flatMap((providerId) => {
    const value = deps.limits.get(providerId)?.value;

    return value ? [value] : [];
  });
}
