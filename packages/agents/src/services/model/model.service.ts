import { registerBunOAuthFlows } from '@earendil-works/pi-ai/bun-oauth';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { join } from 'node:path';
import { PROVIDER } from '../provider/provider.constants';
import { modelLoginsActive, modelLoginsHasPi, modelLoginsOpenPi, modelLoginsRuntime } from './model-logins.utils';
import { modelRouted } from './model.utils';
import type { ModelLogins, ModelService, ModelServiceParams } from '../../types/model.types';

export async function makeModelService({ dataDir, usesPiLogins }: ModelServiceParams): Promise<ModelService> {
  registerBunOAuthFlows();

  const modelsPath = join(dataDir, PROVIDER.modelsFile);

  const logins: ModelLogins = {
    own: await ModelRuntime.create({ authPath: join(dataDir, PROVIDER.credentialsFile), modelsPath }),
    pi: null,
    modelsPath,
    usesPi: usesPiLogins,
  };

  if (usesPiLogins()) {
    await modelLoginsOpenPi(logins);
  }

  const runtime = modelLoginsRuntime(logins);

  return {
    runtime,
    models: modelRouted(runtime),
    hasPi: modelLoginsHasPi,
    reloadLogins: async () => {
      await modelLoginsOpenPi(logins);
      await modelLoginsActive(logins).refresh({ allowNetwork: false });
    },
  };
}
