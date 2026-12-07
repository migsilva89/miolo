import { Errors } from '@miolo/errors';
import { signInField } from './sign-in.utils';
import type * as SignInTypes from '../../types/sign-in.types';
import type { SignInStartInput } from '@miolo/contracts';

export async function signInActionUseFound(deps: SignInTypes.SignInServiceDeps, input: SignInStartInput): Promise<void> {
  const { running, signin } = signInField(deps, input);
  const found = await signin.found(running.context);

  if (!found) {
    throw new Errors.VALIDATION_ERROR({ fields: { [input.key]: { message: 'That account was not found on this computer any more' } } });
  }

  await deps.secrets.actions.set({
    instanceId: input.instanceId,
    key: input.key,
    value: found.secret,
  });
  await deps.onSignedIn(input.instanceId);
}
