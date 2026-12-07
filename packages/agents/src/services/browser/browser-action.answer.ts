import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserAnswer } from '@miolo/contracts';

export function browserActionAnswer(deps: BrowserTypes.BrowserServiceDeps, { id, result, error }: BrowserAnswer) {
  const pending = deps.pending.get(id);

  if (pending) {
    deps.pending.delete(id);
    clearTimeout(pending.timer);
    pending.resolve({ result, error: result ? null : error ?? 'The page did not answer.' });
  }

  return { ok: true as const };
}
