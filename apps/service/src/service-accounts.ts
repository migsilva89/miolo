import { accountConnectorsLoad, makeAccountService, systemOpenUrl } from '@miolo/core';
import { join } from 'node:path';
import { SERVICE_CONNECTOR_IDS, SERVICE_ROOT } from './service.constants';
import { serviceAccountValues, serviceConnectorIds } from './types/service.types';
import type { ServiceAccountsParams } from './types/service.types';

export async function serviceAccounts(dataDir: string, { secrets, instances }: ServiceAccountsParams) {
  const ids = serviceConnectorIds.parse(await Bun.file(join(SERVICE_ROOT, SERVICE_CONNECTOR_IDS)).json().catch(() => ({})));
  const { connectors, problems } = await accountConnectorsLoad(join(SERVICE_ROOT, 'connectors'));

  for (const problem of problems) {
    console.log(problem);
  }

  const serviceAccountLeave = async (id: string): Promise<void> => {
    for (const { context: { instanceId } } of instances.queries.running()) {
      if (instances.queries.accountIds(instanceId).includes(id)) {
        instances.actions.update({
          instanceId,
          change: (instance) => ({
            ...instance,
            settings: Object.fromEntries(Object.entries(serviceAccountValues.parse(instance.settings)).map(([key, value]) => [
              key,
              Array.isArray(value) ? value.filter((item) => item !== id) : value,
            ])),
          }),
        });
      }
    }
  };

  return makeAccountService({
    dataDir,
    connectors,
    ids: (name) => process.env[name] ?? ids[name],
    secrets,
    openUrl: systemOpenUrl,
    onChanged: () => undefined,
    onRemoved: serviceAccountLeave,
  });
}
