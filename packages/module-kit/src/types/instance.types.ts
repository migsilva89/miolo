export interface InstanceAccount {
  account: string;
  kind: 'oauth' | 'app-password';
  secret: string;
}

export interface InstanceContext<Settings extends object = object> {
  instanceId: string;
  label: string;
  settings: Settings;
  dataDir: string;
  secret: (key: string) => Promise<string | null>;
  account: (id: string) => Promise<InstanceAccount | null>;
}
