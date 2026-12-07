import { voiceActionSaveKey } from './voice-action.save-key';
import { voiceActionSpeak } from './voice-action.speak';
import { voiceActionTranscribe } from './voice-action.transcribe';
import { voiceLocalDownload, voiceLocalRemove } from './voice-local.utils';
import { voiceQueryStatus } from './voice-query.status';
import type * as VoiceTypes from '../../types/voice.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeVoiceService(params: VoiceTypes.VoiceServiceParams) {
  const deps: VoiceTypes.VoiceServiceDeps = { ...params, downloads: new Map(), loaded: null, speaker: null };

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
    },
    queries: {
      status: async () => voiceQueryStatus(deps),
    },
  };
}

export type VoiceService = ReturnType<typeof makeVoiceService>;
