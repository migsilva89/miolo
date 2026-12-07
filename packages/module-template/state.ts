import type settings from './settings';
import type { ModuleState } from '@miolo/module-kit';
import type { z } from 'zod';

export default (async ({ settings: { greeting }, label, secret }) => ({
  level: 'calm',
  reason: `${greeting} from ${label}${await secret('token') ? ' (token set)' : ''}`,
})) satisfies ModuleState<z.infer<typeof settings>>;
