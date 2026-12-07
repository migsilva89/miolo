import { Errors } from '@miolo/errors';
import { providerSessionFind, providerSessionView, providerSweep } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';
import type { ProviderAnswerInput, ProviderSession } from '@miolo/contracts';

export function providerActionAnswer(deps: ProviderTypes.ProviderServiceDeps, { id, promptId, answer }: ProviderAnswerInput): ProviderSession {
  providerSweep(deps);
  const session = providerSessionFind(deps, id);

  if (session.status !== 'pending' || session.pending?.promptId !== promptId) {
    throw new Errors.CONFLICT({ internal: 'This sign-in is not waiting for that answer' });
  }

  session.pending.resolve(answer);

  return providerSessionView(session);
}
