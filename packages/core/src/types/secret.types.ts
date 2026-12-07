export interface SecretServiceDeps {
  service: string;
}

export interface SecretTarget {
  instanceId: string;
  key: string;
}

export interface SecretSetParams extends SecretTarget {
  value: string | null;
}

export interface SecretClearParams {
  instanceId: string;
  keys: string[];
}
