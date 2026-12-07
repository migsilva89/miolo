import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { match } from 'ts-pattern';
import { PROVIDER } from './provider.constants';
import type * as ProviderTypes from '../../types/provider.types';
import type { AuthEvent, AuthPrompt } from '@earendil-works/pi-ai';
import type * as ContractsTypes from '@miolo/contracts';

export function providerSweep({ sessions }: ProviderTypes.ProviderServiceDeps): void {
  const now = Date.now();

  for (const [id, session] of sessions) {
    if (now >= session.expiresAt) {
      providerAbort(session);
      sessions.delete(id);
    }
  }
}

export function providerPruneFinished({ sessions }: ProviderTypes.ProviderServiceDeps): void {
  const count = Math.max(0, sessions.size - PROVIDER.maxRetainedSessions + 1);
  const finished = [...sessions].filter(([, session]) => session.status !== 'pending').slice(0, count);

  for (const [id, session] of finished) {
    clearTimeout(session.timeout);
    sessions.delete(id);
  }
}

export function providerAbort(session: ProviderTypes.ProviderLoginRecord): void {
  clearTimeout(session.timeout);

  if (session.status !== 'pending') {
    return;
  }

  session.status = 'cancelled';
  session.prompt = undefined;
  session.pending?.reject(new Errors.CONFLICT({ internal: 'Sign-in cancelled' }));
  session.pending = undefined;

  if (!session.abort.signal.aborted) {
    session.abort.abort();
  }
}

export function providerFinish(session: ProviderTypes.ProviderLoginRecord, status: Exclude<ContractsTypes.ProviderSession['status'], 'pending'>): void {
  if (session.status !== 'pending') {
    return;
  }

  session.status = status;
  session.prompt = undefined;
  session.pending?.reject(new Errors.CONFLICT({ internal: 'Sign-in cancelled' }));
  session.pending = undefined;
  clearTimeout(session.timeout);

  if (status === 'cancelled' && !session.abort.signal.aborted) {
    session.abort.abort();
  }
}

export function providerSessionFind({ sessions }: ProviderTypes.ProviderServiceDeps, id: string): ProviderTypes.ProviderLoginRecord {
  const session = sessions.get(id);

  if (!session || Date.now() >= session.expiresAt) {
    throw new Errors.NOT_FOUND({ resource: 'session', resourceId: id });
  }

  return session;
}

export function providerLatest({ sessions }: ProviderTypes.ProviderServiceDeps): ProviderTypes.ProviderLoginRecord | undefined {
  const current = [...sessions.values()].filter((session) => Date.now() < session.expiresAt).reverse();

  return current.find((session) => session.status === 'pending') ?? current.at(0);
}

export function providerPushEvent(session: ProviderTypes.ProviderLoginRecord, event: AuthEvent): void {
  if (session.status !== 'pending') {
    return;
  }

  session.events.push(providerEventView(event));
  session.events.splice(0, Math.max(0, session.events.length - PROVIDER.maxEvents));
}

export function providerSessionView(session: ProviderTypes.ProviderLoginRecord): ContractsTypes.ProviderSession {
  return {
    id: session.id,
    providerId: session.providerId,
    authType: session.authType,
    status: session.status,
    events: session.events.map((event) => ({ ...event })),
    prompt: session.prompt,
    error: session.error,
  };
}

export function providerPromptView(id: string, prompt: AuthPrompt): ContractsTypes.ProviderPrompt {
  return match(prompt)
    .with({ type: 'select' }, ({ type, message, options }) => ({
      id,
      type,
      message,
      options: options.map(({ id: optionId, label, description }) => ({ id: optionId, label, description })),
    }))
    .otherwise(({ type, message, placeholder }) => ({
      id,
      type,
      message,
      placeholder,
    }));
}

function providerEventView(event: AuthEvent): ContractsTypes.ProviderEvent {
  return match(event)
    .with({ type: 'info' }, ({ type, message, links }) => ({
      type,
      message,
      links: links?.map(({ url, label }) => ({ url, label })),
    }))
    .with({ type: 'auth_url' }, ({ type, url, instructions }) => ({ type, url, instructions }))
    .with({ type: 'device_code' }, ({ type, userCode, verificationUri, intervalSeconds, expiresInSeconds }) => ({
      type,
      userCode,
      verificationUri,
      intervalSeconds,
      expiresInSeconds,
    }))
    .with({ type: 'progress' }, ({ type, message }) => ({ type, message }))
    .exhaustive();
}

export function providerDeviceId(dataDir: string): string {
  const file = join(dataDir, PROVIDER.deviceFile);

  if (existsSync(file)) {
    return readFileSync(file, 'utf8').trim();
  }

  const id = randomUUID();

  mkdirSync(dataDir, { recursive: true });
  writeFileSync(file, id, { mode: 0o600 });

  return id;
}

export function providerCredentialType(usingOAuth: boolean): ContractsTypes.ProviderAuthType {
  return usingOAuth ? 'oauth' : 'api_key';
}
