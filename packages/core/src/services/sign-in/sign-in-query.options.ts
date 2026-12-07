import { signInField } from './sign-in.utils';
import type * as SignInTypes from '../../types/sign-in.types';
import type { SignInOptions, SignInStartInput } from '@miolo/contracts';

export async function signInQueryOptions(deps: SignInTypes.SignInServiceDeps, input: SignInStartInput): Promise<SignInOptions> {
  const { running, signin } = signInField(deps, input);
  const secret = await running.context.secret(input.key);

  const [found, account] = await Promise.all([
    secret ? null : signin.found(running.context).catch(() => null),
    secret ? signin.account(running.context, secret).catch(() => null) : null,
  ]);

  return { name: signin.name, deviceFlow: signin.deviceFlow !== null, found: found?.account ?? null, account };
}
