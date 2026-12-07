import { Errors, errorsReason } from '@miolo/errors';
import { signInEnd, signInField, signInPending } from './sign-in.utils';
import type * as SignInTypes from '../../types/sign-in.types';
import type { SignInSession, SignInStartInput } from '@miolo/contracts';

export async function signInActionStart(deps: SignInTypes.SignInServiceDeps, input: SignInStartInput): Promise<SignInSession> {
  const { instanceId, key } = input;
  const { running, signin: { deviceFlow: signin } } = signInField(deps, input);

  if (!signin) {
    throw new Errors.VALIDATION_ERROR({ fields: { [key]: { message: 'Signing in is not offered here; paste a token instead' } } });
  }

  const previous = deps.sessions.get(instanceId);

  if (previous) {
    signInEnd(previous, 'cancelled', null);
  }

  const started = await signin.start(running.context);

  if (started.status === 'failed') {
    throw new Errors.VALIDATION_ERROR({ fields: { [key]: { message: started.reason } } });
  }

  const record: SignInTypes.SignInRecord = {
    session: { key, userCode: started.userCode, verificationUri: started.verificationUri, status: 'pending', reason: null },
    deviceCode: started.deviceCode,
    intervalMs: Math.max(1, started.intervalSeconds) * 1000,
    expiresAt: Date.now() + started.expiresInSeconds * 1000,
  };

  const signInPoll = async (): Promise<void> => {
    if (record.session.status !== 'pending') {
      return;
    }

    if (Date.now() >= record.expiresAt) {
      signInEnd(record, 'expired', 'The code expired before it was used.');
      return;
    }

    const answer = await signin.poll(running.context, record.deviceCode).catch((error: unknown) => ({
      status: 'failed' as const,
      reason: errorsReason(error),
    }));

    if (!signInPending(record)) {
      return;
    }

    if (answer.status === 'done') {
      await deps.secrets.actions.set({
        instanceId,
        key,
        value: answer.secret,
      });
      signInEnd(record, 'done', null);
      await deps.onSignedIn(instanceId);

      return;
    }

    if (answer.status === 'failed') {
      signInEnd(record, 'failed', answer.reason);
      return;
    }

    record.intervalMs += answer.status === 'slower' ? 5000 : 0;
    record.timer = setTimeout(() => void signInPoll(), record.intervalMs);
  };

  record.timer = setTimeout(() => void signInPoll(), record.intervalMs);
  deps.sessions.set(instanceId, record);

  return record.session;
}
