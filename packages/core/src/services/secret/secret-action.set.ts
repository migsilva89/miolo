import { SECRET_MAX_BYTES, SECRET_PARTS_MARK } from './secret.constants';
import { secretDeleteParts, secretName, secretPartName, secretSplit } from './secret.utils';
import type * as SecretTypes from '../../types/secret.types';

export async function secretActionSet({ service }: SecretTypes.SecretServiceDeps, { value, ...target }: SecretTypes.SecretSetParams): Promise<void> {
  const name = secretName(target);

  await secretDeleteParts(service, name);

  if (value === null) {
    await Bun.secrets.delete({ service, name });
    return;
  }

  if (Buffer.byteLength(value) <= SECRET_MAX_BYTES && !value.startsWith(SECRET_PARTS_MARK)) {
    await Bun.secrets.set({
      service,
      name,
      value,
    });
    return;
  }

  const parts = secretSplit(value);

  await Promise.all(parts.map(async (part, index) => Bun.secrets.set({
    service,
    name: secretPartName(name, index + 1),
    value: part,
  })));
  await Bun.secrets.set({
    service,
    name,
    value: `${SECRET_PARTS_MARK}${parts.length}`,
  });
}
