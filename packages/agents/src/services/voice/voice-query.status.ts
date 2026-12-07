import { VOICE_CLOUD_PROVIDERS } from '@miolo/contracts';
import { voiceLocalStates } from './voice-local.utils';
import { VOICE_PROVIDER_NAMES } from './voice.constants';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function voiceQueryStatus(deps: VoiceTypes.VoiceServiceDeps): Promise<ContractsTypes.VoiceStatus> {
  const held = await Promise.all(VOICE_CLOUD_PROVIDERS.map(async (id) => deps.keys.get(id)));

  return {
    settings: deps.settings(),
    providers: VOICE_CLOUD_PROVIDERS.map((id, index) => ({ id, name: VOICE_PROVIDER_NAMES[id], state: held[index] ? 'connected' : 'needs-key' })),
    models: voiceLocalStates(deps),
  };
}
