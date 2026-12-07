import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { accountClaims, accountClaimText, accountConnectorChecked, accountConnectorExport, accountJsonBody, accountStoredList, accountTokenAnswer, accountTokenError } from '../../types/account.types';
import { moduleDirs, moduleFile } from '../module/module.utils';
import { ACCOUNT_FILE, ACCOUNT_PAGE_HEADERS, ACCOUNT_PAGE_STYLE, ACCOUNT_SECRETS, ACCOUNT_TOKEN_MS } from './account.constants';
import type * as AccountTypes from '../../types/account.types';
import type * as ContractsTypes from '@miolo/contracts';
import type * as ModuleKitTypes from '@miolo/module-kit';

async function accountConnectorImport(folder: string): Promise<AccountTypes.AccountConnectorFound> {
  const file = moduleFile(folder, 'connector');

  if (!file) {
    return { connector: null, problem: null };
  }

  try {
    const exported = accountConnectorExport.parse(await import(file)).default;
    const checked = accountConnectorChecked.safeParse(exported);

    if (!checked.success) {
      return { connector: null, problem: `connector in ${folder}: ${checked.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}` };
    }

    // SAFETY: the shape was checked above; zod keeps the connector's `check` function as written.
    return { connector: exported as ModuleKitTypes.ModuleConnector, problem: null };
  } catch (error) {
    return { connector: null, problem: `connector in ${folder}: ${String(error)}` };
  }
}

export async function accountConnectorsLoad(dir: string): Promise<AccountTypes.AccountConnectorsLoaded> {
  const loaded = existsSync(dir) ? await Promise.all(moduleDirs(dir).map(async (folder) => accountConnectorImport(folder))) : [];

  return {
    connectors: new Map(loaded.flatMap(({ connector }) => (connector ? [[connector.id, connector] as const] : []))),
    problems: loaded.flatMap(({ problem }) => (problem ? [problem] : [])),
  };
}

export function accountRead({ dataDir }: Pick<AccountTypes.AccountServiceDeps, 'dataDir'>): AccountTypes.AccountStored[] {
  const file = join(dataDir, ACCOUNT_FILE);

  if (!existsSync(file)) {
    return [];
  }

  try {
    return accountStoredList.parse(JSON.parse(readFileSync(file, 'utf8')));
  } catch (error) {
    throw new Errors.CONFLICT({ internal: `${file} cannot be read, so the connected accounts are left as they are: ${String(error)}` });
  }
}

export function accountWrite(deps: AccountTypes.AccountServiceDeps, list: AccountTypes.AccountStored[]): void {
  const file = join(deps.dataDir, ACCOUNT_FILE);

  mkdirSync(deps.dataDir, { recursive: true });
  writeFileSync(`${file}.tmp`, `${JSON.stringify(list, null, 2)}\n`, { mode: 0o600 });
  renameSync(`${file}.tmp`, file);
  deps.onChanged();
}

export function accountSecret(id: string): AccountTypes.AccountSecretTarget {
  return { instanceId: ACCOUNT_SECRETS, key: id };
}

export function accountConnector(deps: AccountTypes.AccountServiceDeps, id: string): ModuleKitTypes.ModuleConnector {
  const connector = deps.connectors.get(id);

  if (!connector) {
    throw new Errors.NOT_FOUND({ resource: 'connector', resourceId: id });
  }

  return connector;
}

export function accountOAuth(deps: AccountTypes.AccountServiceDeps, connector: ModuleKitTypes.ModuleConnector) {
  const way = connector.ways.find((candidate): candidate is ModuleKitTypes.ConnectorOAuth => candidate.kind === 'oauth');
  const clientId = way ? deps.ids(way.clientIdName) : undefined;

  if (!way || !clientId) {
    return null;
  }

  return { way, clientId };
}

export function accountMcpClient(deps: AccountTypes.AccountServiceDeps, way: ModuleKitTypes.ConnectorMcp) {
  const clientId = way.clientIdName ? deps.ids(way.clientIdName) : undefined;

  return clientId ? { clientId, device: way.device } : null;
}

export function accountPassword(connector: ModuleKitTypes.ModuleConnector): ModuleKitTypes.ConnectorAppPassword | null {
  return connector.ways.find((candidate): candidate is ModuleKitTypes.ConnectorAppPassword => candidate.kind === 'app-password') ?? null;
}

export function accountConnectorSummary(deps: AccountTypes.AccountServiceDeps, connector: ModuleKitTypes.ModuleConnector): ContractsTypes.AccountConnector {
  return {
    id: connector.id,
    name: connector.name,
    icon: connector.icon,
    ways: connector.ways.flatMap((way): ContractsTypes.AccountWay[] => {
      if (way.kind === 'oauth') {
        return accountOAuth(deps, connector) ? [{ kind: 'oauth', scopes: Object.keys(way.scopes) }] : [];
      }

      if (way.kind === 'app-password') {
        return [{
          kind: 'app-password',
          label: way.label,
          help: way.help,
          hint: way.hint,
          scopes: way.scopes,
        }];
      }

      return way.clientIdName && !accountMcpClient(deps, way) ? [] : [{
        kind: 'mcp',
        url: way.url,
        about: way.about,
      }];
    }),
  };
}

export function accountSummaryOf(
  deps: AccountTypes.AccountServiceDeps,
  { addedAt: _addedAt, ...stored }: AccountTypes.AccountStored,
): ContractsTypes.AccountSummary {
  return { ...stored, connectorName: deps.connectors.get(stored.connector)?.name ?? stored.connector };
}

export function accountOfToken(idToken: string | undefined, claims: string[]): string | null {
  const payload = idToken?.split('.')[1];

  if (!payload) {
    return null;
  }

  try {
    const parsed = accountClaims.parse(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')));

    return claims.map((claim) => accountClaimText.safeParse(parsed[claim])).find((found) => found.success)?.data ?? null;
  } catch {
    return null;
  }
}

export async function accountToken(url: string, body: URLSearchParams): Promise<AccountTypes.AccountTokenResult> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
    body,
    signal: AbortSignal.timeout(ACCOUNT_TOKEN_MS),
  });

  const json = accountJsonBody.parse(await response.json().catch(() => null));
  const answer = accountTokenAnswer.safeParse(json);

  if (response.ok && answer.success) {
    return { ok: true, answer: answer.data };
  }

  const failure = accountTokenError.safeParse(json);

  return {
    ok: false,
    error: failure.success ? failure.data.error : `http_${response.status}`,
    reason: failure.success ? failure.data.error_description ?? failure.data.error : `the service answered ${response.status}`,
  };
}

export function accountSave(deps: AccountTypes.AccountServiceDeps, entry: AccountTypes.AccountSaveParams): AccountTypes.AccountStored {
  const list = accountRead(deps);

  const same = list.find((stored) => (
    stored.connector === entry.connector && stored.way === entry.way && stored.account.toLowerCase() === entry.account.toLowerCase()
  ));

  const saved: AccountTypes.AccountStored = {
    ...entry,
    id: same?.id ?? `${entry.connector}-${randomUUID().slice(0, 8)}`,
    addedAt: same?.addedAt ?? new Date().toISOString(),
    scopes: [...new Set([...same?.scopes ?? [], ...entry.scopes])],
    state: 'ok',
    reason: null,
  };

  accountWrite(deps, [...list.filter((stored) => stored.id !== saved.id), saved]);

  return saved;
}

export function accountNeedsYou(deps: AccountTypes.AccountServiceDeps, { id, reason }: AccountTypes.AccountNeedsYouParams): void {
  accountWrite(deps, accountRead(deps).map((stored) => (stored.id === id ? { ...stored, state: 'needs-you' as const, reason } : stored)));
}

export function accountEnd(record: AccountTypes.AccountSessionRecord, session: Partial<ContractsTypes.AccountSession>): void {
  if (record.session.status === 'pending') {
    record.session = { ...record.session, ...session };
  }

  record.stop();
}

export function accountPage(text: string): Response {
  const page = `<!doctype html><meta charset="utf-8"><title>Miolo</title><body style="${ACCOUNT_PAGE_STYLE}"><p>${text}</p></body>`;

  return new Response(page, { headers: ACCOUNT_PAGE_HEADERS });
}
