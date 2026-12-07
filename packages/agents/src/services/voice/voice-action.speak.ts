import { VOICE_SPEECH_VOICES } from '@miolo/contracts';
import { voiceLocalSpeak } from './voice-local.utils';
import { VOICE_PROVIDER_NAMES } from './voice.constants';
import { voiceCloudSpeak, voiceKeyOf, voiceSpokenText } from './voice.utils';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function voiceActionSpeak(
  deps: VoiceTypes.VoiceServiceDeps,
  input: ContractsTypes.VoiceSpeakInput,
): Promise<ContractsTypes.VoiceSpeakResult> {
  const { speech, dictation } = deps.settings();

  if (!speech) {
    return { audio: null, reason: 'Choose a voice for replies in Settings → Voice first.', speed: 1 };
  }

  const voices: readonly string[] = VOICE_SPEECH_VOICES[speech.provider];

  const utterance: VoiceTypes.VoiceUtterance = {
    text: voiceSpokenText(input.text),
    voice: input.voice && voices.includes(input.voice) ? input.voice : voices[0] ?? '',
    language: input.language ?? dictation?.language ?? 'auto',
    speed: 1,
  };

  if (!utterance.text) {
    return { audio: null, reason: null, speed: speech.speed };
  }

  const voiceActionSpeakResult = (sound: VoiceTypes.VoiceSound): ContractsTypes.VoiceSpeakResult => (
    sound.kind === 'audio' ? { audio: sound.wav.toString('base64'), reason: null, speed: speech.speed } : { audio: null, reason: sound.reason, speed: speech.speed }
  );

  if (speech.provider === 'local') {
    return voiceActionSpeakResult(await voiceLocalSpeak(deps, utterance));
  }

  const keyed = await voiceKeyOf(deps, speech.provider);

  if (!keyed) {
    return { audio: null, reason: `${VOICE_PROVIDER_NAMES[speech.provider]} needs a key. Add it in Settings → Voice.`, speed: speech.speed };
  }

  return voiceActionSpeakResult(await voiceCloudSpeak(keyed, utterance));
}
