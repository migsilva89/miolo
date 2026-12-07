import { accountSummary } from '@miolo/contracts';
import { z } from 'zod';
import type { SecretService } from '../services/secret/secret.service';
import type { AccountSession } from '@miolo/contracts';
import type { InstanceAccount, ModuleConnector } from '@miolo/module-kit';

const accountStored = accountSummary.omit({ connectorName: true }).extend({ addedAt: z.string() });

export const accountStoredList = z.array(accountStored).catch([]);

export type AccountStored = z.infer<typeof accountStored>;

const accountCall = z.function();

const accountVariable = z.string().regex(/^[A-Z][A-Z0-9_]*$/u);

export const accountConnectorChecked = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/u),
  name: z.string().min(1),
  icon: z.string().min(1).max(8000),
  ways: z.array(z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('oauth'),
      authorize: z.url({ protocol: /^https$/u }),
      token: z.url({ protocol: /^https$/u }),
      clientIdName: accountVariable,
      scopes: z.record(z.string(), z.array(z.string()).min(1)),
      always: z.array(z.string()),
      params: z.record(z.string(), z.string()).optional(),
      accountClaims: z.array(z.string()).min(1),
    }),
    z.object({
      kind: z.literal('app-password'),
      label: z.string().min(1),
      help: z.url({ protocol: /^https$/u }),
      hint: z.string().min(1),
      scopes: z.array(z.string()),
      check: accountCall,
    }),
    z.object({
      kind: z.literal('mcp'),
      url: z.url({ protocol: /^https$/u }),
      about: z.string().min(1),
      clientIdName: z.string().min(1).optional(),
      device: z.object({
        code: z.url({ protocol: /^https$/u }),
        token: z.url({ protocol: /^https$/u }),
        scopes: z.array(z.string().min(1)).optional(),
      }).optional(),
    }),
  ])).min(1),
});

export const accountConnectorExport = z.looseObject({ default: z.unknown() });

export const accountTokenAnswer = z.looseObject({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.coerce.number().optional(),
  id_token: z.string().optional(),
});

export type AccountTokenAnswer = z.infer<typeof accountTokenAnswer>;

export const accountTokenError = z.looseObject({
  error: z.string(),
  error_description: z.string().optional(),
});

export const accountClaims = z.record(z.string(), z.json());

export const accountJsonBody = z.json().catch(null);

export const accountClaimText = z.string().min(1);

export type AccountTokenResult = { ok: true; answer: AccountTokenAnswer } | { ok: false; error: string; reason: string };

export interface AccountConnectorsLoaded {
  connectors: Map<string, ModuleConnector>;
  problems: string[];
}

export interface AccountServiceParams {
  dataDir: string;
  connectors: Map<string, ModuleConnector>;
  ids: (name: string) => string | undefined;
  secrets: SecretService;
  openUrl: (url: string) => void;
  onChanged: () => void;
  onRemoved: (id: string) => Promise<void>;
}

export interface AccountSessionRecord {
  session: AccountSession;
  stop: () => void;
}

export interface AccountToken {
  value: string;
  until: number;
}

export interface AccountServiceDeps extends AccountServiceParams {
  sessions: Map<string, AccountSessionRecord>;
  tokens: Map<string, AccountToken>;
  renewing: Map<string, Promise<InstanceAccount | null>>;
}

export interface AccountIdParams {
  id: string;
}

export interface AccountSaveParams {
  connector: string;
  way: AccountStored['way'];
  account: string;
  scopes: string[];
}

export interface AccountSecretTarget {
  instanceId: string;
  key: string;
}

export interface AccountNeedsYouParams {
  id: string;
  reason: string;
}

export interface AccountConnectorFound {
  connector: ModuleConnector | null;
  problem: string | null;
}

export interface AccountStartState {
  redirect: string;
  record: AccountSessionRecord | null;
}
