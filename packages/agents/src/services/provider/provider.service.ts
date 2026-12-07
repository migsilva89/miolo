import { providerActionAnswer } from './provider-action.answer';
import { providerActionCancel } from './provider-action.cancel';
import { providerActionConnect } from './provider-action.connect';
import { providerActionDisconnect } from './provider-action.disconnect';
import { providerQueryDetect } from './provider-query.detect';
import { providerQueryLimits } from './provider-query.limits';
import { providerQueryList } from './provider-query.list';
import { providerQueryModels } from './provider-query.models';
import { providerQuerySession } from './provider-query.session';
import { providerAbort } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';
import type { ProviderAnswerInput, ProviderConnectInput } from '@miolo/contracts';

export function makeProviderService(params: ProviderTypes.ProviderServiceParams) {
  const deps: ProviderTypes.ProviderServiceDeps = { ...params, sessions: new Map(), limits: new Map() };

  let detected: ReturnType<typeof providerQueryDetect> | null = null;

  return {
    actions: {
      connect: (input: ProviderConnectInput) => providerActionConnect(deps, input),
      answer: (input: ProviderAnswerInput) => providerActionAnswer(deps, input),
      cancel: (input: ProviderTypes.ProviderSessionParams) => providerActionCancel(deps, input),
      disconnect: async (input: ProviderTypes.ProviderTargetParams) => providerActionDisconnect(deps, input),
      piLogins: async (isOn: boolean) => {
        deps.limits.clear();
        await deps.models.reloadLogins();

        return { isAvailable: deps.models.hasPi(), isOn };
      },
      close: () => {
        for (const session of deps.sessions.values()) {
          providerAbort(session);
        }

        deps.sessions.clear();
      },
    },
    queries: {
      list: () => providerQueryList(deps),
      session: (input: ProviderTypes.ProviderSessionParams) => providerQuerySession(deps, input),
      models: () => providerQueryModels(deps),
      limits: async () => providerQueryLimits(deps),
      detect: async () => (detected ??= providerQueryDetect()),
      hasPi: () => deps.models.hasPi(),
    },
  };
}

export type ProviderService = ReturnType<typeof makeProviderService>;
