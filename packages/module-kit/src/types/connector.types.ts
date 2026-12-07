export interface ConnectorOAuth {
  kind: 'oauth';
  authorize: string;
  token: string;
  clientIdName: string;
  scopes: Record<string, string[]>;
  always: string[];
  params?: Record<string, string>;
  accountClaims: string[];
}

export interface ConnectorAppPassword {
  kind: 'app-password';
  label: string;
  help: string;
  hint: string;
  scopes: string[];
  check(account: string, secret: string): Promise<string | null>;
}

export interface ConnectorDevice {
  code: string;
  token: string;
  scopes?: string[];
}

export interface ConnectorMcp {
  kind: 'mcp';
  url: string;
  about: string;
  clientIdName?: string;
  device?: ConnectorDevice;
}

export type ConnectorWay = ConnectorOAuth | ConnectorAppPassword | ConnectorMcp;
