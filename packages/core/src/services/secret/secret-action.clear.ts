import { secretDeleteParts, secretName } from './secret.utils';
import type * as SecretTypes from '../../types/secret.types';

export async function secretActionClear({ service }: SecretTypes.SecretServiceDeps, { instanceId, keys }: SecretTypes.SecretClearParams): Promise<void> {
  await Promise.all(keys.map(async (key) => {
    const name = secretName({ instanceId, key });

    await secretDeleteParts(service, name);
    await Bun.secrets.delete({ service, name });
  }));
}
