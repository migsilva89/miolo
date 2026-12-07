import { secretActionClear } from './secret-action.clear';
import { secretActionSet } from './secret-action.set';
import { secretQueryGet } from './secret-query.get';
import type * as SecretTypes from '../../types/secret.types';

export function makeSecretService(deps: SecretTypes.SecretServiceDeps) {
  return {
    actions: {
      set: async (params: SecretTypes.SecretSetParams) => secretActionSet(deps, params),
      clear: async (params: SecretTypes.SecretClearParams) => secretActionClear(deps, params),
    },
    queries: {
      get: async (target: SecretTypes.SecretTarget) => secretQueryGet(deps, target),
      store: (instanceId: string) => ({
        get: async (key: string) => secretQueryGet(deps, { instanceId, key }),
        set: async (key: string, value: string) => secretActionSet(deps, {
          instanceId,
          key,
          value,
        }),
      }),
    },
  };
}

export type SecretService = ReturnType<typeof makeSecretService>;
