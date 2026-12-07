import { Errors } from '@miolo/errors';
import type { ModuleLoaded } from '../../types/module.types';
import type { SettingsServiceDeps } from '../../types/settings.types';
import type { z } from 'zod';

export function settingsModule({ instances }: SettingsServiceDeps, instanceId: string): ModuleLoaded {
  const instance = instances.queries.find(instanceId);
  const module = instances.queries.modules().get(instance.module);

  if (!module) {
    throw new Errors.NOT_FOUND({ resource: 'module', resourceId: instance.module });
  }

  return module;
}

export function settingsInvalid(issues: z.core.$ZodIssue[]): InstanceType<typeof Errors.VALIDATION_ERROR> {
  return new Errors.VALIDATION_ERROR({
    fields: Object.fromEntries(issues.map((issue) => [issue.path.join('.') || '_', { message: issue.message }])),
  });
}
