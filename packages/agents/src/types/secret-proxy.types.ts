import type { CompletedRequest, Mockttp, requestSteps } from 'mockttp';

export interface SecretProxyServiceParams {
  source: SecretProxySource;
  folder: string;
}

export interface SecretProxyServiceDeps extends SecretProxyServiceParams {
  state: SecretProxyState;
}

export interface SecretProxyState {
  server: Mockttp | null;
  starting: Promise<void> | null;
  swapped: Map<string, SecretProxySwap[]>;
}

export interface SecretProxySwap {
  placeholder: string;
  value: string;
}

export interface SecretProxySwapParams {
  request: CompletedRequest;
}

export interface SecretProxyScrubParams {
  response: requestSteps.PassThroughResponse;
  request: CompletedRequest;
}
export interface SecretProxyRule {
  name: string;
  hosts: string[];
}

export interface SecretProxySource {
  queries: {
    rules: () => Promise<SecretProxyRule[]>;
    value: (params: SecretProxyValueParams) => Promise<string | null>;
  };
}

export interface SecretProxyValueParams {
  name: string;
}

export interface SecretProxySeen {
  name: string;
  qualified: string;
  hosts: string[];
}

export interface SecretProxyEnvParams {
  seen: SecretProxySeen[];
}
