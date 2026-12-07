import type { InstanceService } from '../services/instance/instance.service';
import type { SecretService } from '../services/secret/secret.service';
import type { InstanceRunning } from './instance.types';
import type { SignInSession } from '@miolo/contracts';
import type { ModuleSignIn } from '@miolo/module-kit';

export interface SignInRecord {
  session: SignInSession;
  deviceCode: string;
  intervalMs: number;
  expiresAt: number;
  timer?: ReturnType<typeof setTimeout>;
}

export interface SignInServiceParams {
  instances: InstanceService;
  secrets: SecretService;
  onSignedIn: (instanceId: string) => Promise<void>;
}

export interface SignInServiceDeps extends SignInServiceParams {
  sessions: Map<string, SignInRecord>;
}

export interface SignInTargetParams {
  instanceId: string;
}

export interface SignInField {
  running: InstanceRunning;
  signin: ModuleSignIn;
}
