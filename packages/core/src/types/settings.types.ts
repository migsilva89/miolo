import type { InstanceService } from '../services/instance/instance.service';
import type { SecretService } from '../services/secret/secret.service';

export interface SettingsServiceDeps {
  instances: InstanceService;
  secrets: SecretService;
}
