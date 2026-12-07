import type { BrainPoint } from '../components/brain/hub/shape';
import type { SettingsProperty } from './settings.types';
import type { SettingsGetResult, SignInSession } from '@miolo/contracts';

export type WelcomeConnectPhase =
  | { kind: 'loading' }
  | { kind: 'looking' }
  | { kind: 'found'; account: string; hasDeviceFlow: boolean }
  | { kind: 'choose'; reason: string | null }
  | { kind: 'device'; session: SignInSession }
  | { kind: 'paste'; reason: string | null }
  | { kind: 'fields' }
  | { kind: 'reading'; since: number }
  | { kind: 'done' };

export interface WelcomeConnectSetup {
  signInKey: string | null;
  signInName: string;
  needed: [string, SettingsProperty][];
  values: SettingsGetResult['values'];
}

export interface WelcomeSoundMix {
  context: AudioContext;
  master: GainNode;
  reverb: ConvolverNode;
}

export interface WelcomeSoundCues {
  cards: { at: number; faces: number }[];
  chats: { at: number; typingAt: number; ticks: number }[];
  tailAt: number;
}

export interface WelcomeSound {
  mute: (isMuted: boolean) => void;
  fade: () => void;
  close: () => void;
}

export interface WelcomeIntroPoint {
  x: number;
  y: number;
}

export interface WelcomeIntroNote {
  point: BrainPoint;
  color: string;
  size: number;
  born: number;
}

export interface WelcomeIntroFibre {
  from: WelcomeIntroNote;
  to: WelcomeIntroNote;
  born: number;
}

export interface WelcomeIntroWire {
  from: WelcomeIntroPoint;
  bend: WelcomeIntroPoint;
  to: WelcomeIntroPoint;
  born: number;
}

export interface WelcomeIntroScene {
  width: number;
  height: number;
  points: BrainPoint[];
  notes: WelcomeIntroNote[];
  fibres: WelcomeIntroFibre[];
  wires: WelcomeIntroWire[];
}
