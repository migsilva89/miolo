import { useSyncExternalStore } from 'react';
import { voiceSpeakNow, voiceSpeakStart, voiceSpeakStop, voiceSpeakSubscribe } from '../services/voice/voice-speak.utils';

export function useVoiceSpeak() {
  const state = useSyncExternalStore(voiceSpeakSubscribe, voiceSpeakNow);

  return { ...state, speak: voiceSpeakStart, stop: voiceSpeakStop };
}
