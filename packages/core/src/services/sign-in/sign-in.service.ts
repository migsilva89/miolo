import { signInActionStart } from './sign-in-action.start';
import { signInActionUseFound } from './sign-in-action.use-found';
import { signInQueryOptions } from './sign-in-query.options';
import { signInEnd } from './sign-in.utils';
import type * as SignInTypes from '../../types/sign-in.types';
import type { SignInStartInput } from '@miolo/contracts';

export function makeSignInService(params: SignInTypes.SignInServiceParams) {
  const deps: SignInTypes.SignInServiceDeps = { ...params, sessions: new Map() };

  return {
    actions: {
      start: async (input: SignInStartInput) => signInActionStart(deps, input),
      useFound: async (input: SignInStartInput) => signInActionUseFound(deps, input),
      cancel: ({ instanceId }: SignInTypes.SignInTargetParams) => {
        const record = deps.sessions.get(instanceId);

        if (record) {
          signInEnd(record, 'cancelled', null);
        }
      },
    },
    queries: {
      options: async (input: SignInStartInput) => signInQueryOptions(deps, input),
      session: ({ instanceId }: SignInTypes.SignInTargetParams) => deps.sessions.get(instanceId)?.session ?? null,
    },
  };
}

export type SignInService = ReturnType<typeof makeSignInService>;
