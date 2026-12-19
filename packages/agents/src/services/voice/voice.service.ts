import { voiceActionSaveKey } from './voice-action.save-key';
import { voiceActionSpeak } from './voice-action.speak';
import { voiceActionTranscribe } from './voice-action.transcribe';
import { voiceLocalDownload, voiceLocalRemove } from './voice-local.utils';
import { voiceQueryStatus } from './voice-query.status';
import { voiceTalkClose, voiceTalkHear, voiceTalkMute, voiceTalkOpen, voiceTalkWatch } from './voice-talk.utils';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeVoiceService(params: VoiceTypes.VoiceServiceParams) {
  const deps: VoiceTypes.VoiceServiceDeps = { ...params, downloads: new Map(), loaded: null, speaker: null, talk: null };

  return {
    actions: {
      download: async (input: ContractsTypes.VoiceModelInput) => {
        voiceLocalDownload(deps, input.model);

        return voiceQueryStatus(deps);
      },
      remove: async (input: ContractsTypes.VoiceModelInput) => {
        await voiceLocalRemove(deps, input.model);

        return voiceQueryStatus(deps);
      },
      transcribe: async (input: ContractsTypes.VoiceTranscribeInput) => voiceActionTranscribe(deps, input),
      speak: async (input: ContractsTypes.VoiceSpeakInput) => voiceActionSpeak(deps, input),
      saveKey: async (input: ContractsTypes.VoiceKeySaveInput) => voiceActionSaveKey(deps, input),
      talkOpen: async () => voiceTalkOpen(deps),
      talkHear: (input: ContractsTypes.VoiceTalkHearInput) => voiceTalkHear(deps, input),
      talkMute: (input: ContractsTypes.VoiceTalkMuteInput) => voiceTalkMute(deps, input),
      talkClose: (input: ContractsTypes.VoiceTalkTarget) => voiceTalkClose(deps, input),
    },
    queries: {
      status: async () => voiceQueryStatus(deps),
      talkWatch: (input: VoiceTypes.VoiceTalkWatchParams) => voiceTalkWatch(deps, input),
    },
  };
}

export type VoiceService = ReturnType<typeof makeVoiceService>;
