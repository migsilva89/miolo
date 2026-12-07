import { voiceLocalTranscribe } from './voice-local.utils';
import { VOICE_PROVIDER_NAMES } from './voice.constants';
import { voiceCloudTranscribe, voiceKeyOf } from './voice.utils';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function voiceActionTranscribe(
  deps: VoiceTypes.VoiceServiceDeps,
  { audio }: ContractsTypes.VoiceTranscribeInput,
): Promise<ContractsTypes.VoiceTranscribeResult> {
  const { dictation } = deps.settings();

  if (!dictation) {
    return { text: null, reason: 'Choose how to dictate first.' };
  }

  const wav = Buffer.from(audio, 'base64');

  if (dictation.provider === 'local') {
    const tried = await voiceLocalTranscribe(deps, dictation.model ?? 'parakeet-v3', { wav, language: dictation.language });

    return tried.kind === 'text' ? { text: tried.text, reason: null } : { text: null, reason: tried.reason };
  }

  const keyed = await voiceKeyOf(deps, dictation.provider);

  if (!keyed) {
    return { text: null, reason: `${VOICE_PROVIDER_NAMES[dictation.provider]} needs a key. Add it in Settings → Voice.` };
  }

  const tried = await voiceCloudTranscribe(keyed, { wav, language: dictation.language });

  return tried.kind === 'text' ? { text: tried.text, reason: null } : { text: null, reason: tried.reason };
}
