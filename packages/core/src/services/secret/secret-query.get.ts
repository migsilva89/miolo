import { secretName, secretPartCount, secretPartName } from './secret.utils';
import type * as SecretTypes from '../../types/secret.types';

export async function secretQueryGet({ service }: SecretTypes.SecretServiceDeps, target: SecretTypes.SecretTarget): Promise<string | null> {
  const name = secretName(target);
  const stored = await Bun.secrets.get({ service, name });
  const count = secretPartCount(stored);

  if (count === 0) {
    return stored;
  }

  const parts = await Promise.all(Array.from({ length: count }, async (_, index) => Bun.secrets.get({ service, name: secretPartName(name, index + 1) })));

  return parts.every((part) => part !== null) ? parts.join('') : null;
}
