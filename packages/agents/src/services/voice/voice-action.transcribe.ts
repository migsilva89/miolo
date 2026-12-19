import { voiceTranscribeWav } from './voice-transcribe.utils';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function voiceActionTranscribe(
  deps: VoiceTypes.VoiceServiceDeps,
  { audio }: ContractsTypes.VoiceTranscribeInput,
): Promise<ContractsTypes.VoiceTranscribeResult> {
  return voiceTranscribeWav(deps, Buffer.from(audio, 'base64'));
}
