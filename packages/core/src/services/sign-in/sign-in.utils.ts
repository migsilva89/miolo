import { Errors } from '@miolo/errors';
import { moduleSettingsSchema } from '../module/module.utils';
import type { InstanceRunning } from '../../types/instance.types';
import type * as SignInTypes from '../../types/sign-in.types';
import type { SignInSession, SignInStartInput } from '@miolo/contracts';

function signInRunning({ instances }: SignInTypes.SignInServiceDeps, instanceId: string): InstanceRunning {
  const running = instances.queries.running().find((candidate) => candidate.context.instanceId === instanceId);

  if (!running) {
    throw new Errors.NOT_FOUND({ resource: 'instance', resourceId: instanceId });
  }

  return running;
}

export function signInEnd(record: SignInTypes.SignInRecord, status: Exclude<SignInSession['status'], 'pending'>, reason: string | null): void {
  clearTimeout(record.timer);

  if (record.session.status === 'pending') {
    record.session = { ...record.session, status, reason };
  }
}

export function signInPending(record: SignInTypes.SignInRecord): boolean {
  return record.session.status === 'pending';
}

export function signInField(deps: SignInTypes.SignInServiceDeps, { instanceId, key }: SignInStartInput): SignInTypes.SignInField {
  const running = signInRunning(deps, instanceId);
  const field = moduleSettingsSchema(running.module.settings).properties?.[key];

  if (!running.module.signin || field?.secret !== true || field.signIn !== true) {
    throw new Errors.VALIDATION_ERROR({ fields: { [key]: { message: 'This setting is not filled by signing in' } } });
  }

  return { running, signin: running.module.signin };
}
