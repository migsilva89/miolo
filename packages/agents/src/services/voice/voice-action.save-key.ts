import { voiceCloudCheck } from './voice.utils';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function voiceActionSaveKey(
  deps: VoiceTypes.VoiceServiceParams,
  { provider, key }: ContractsTypes.VoiceKeySaveInput,
): Promise<ContractsTypes.VoiceCheckResult> {
  const reason = await voiceCloudCheck({ provider, key });

  if (reason === null) {
    await deps.keys.set(provider, key);
  }

  return { ok: reason === null, reason };
}
