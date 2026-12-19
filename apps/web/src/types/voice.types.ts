export interface VoiceSpeakState {
  key: string | null;
  phase: 'idle' | 'loading' | 'playing';
  failure: { key: string; reason: string } | null;
}

export interface VoiceSpeakRun {
  id: number;
  audio: HTMLAudioElement | null;
  finish: (() => void) | null;
  chunks: string[];
  isOpen: boolean;
  wake: (() => void) | null;
}

export interface VoiceSpeakStream {
  add: (text: string) => void;
  end: () => void;
}

export interface VoiceSpeakStore {
  state: VoiceSpeakState;
}
