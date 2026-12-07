import { HELLO_EXAMPLES } from './hello.constants';
import type settings from './settings';
import type { ModuleChoices } from '@miolo/module-kit';
import type { z } from 'zod';

export default ((_context, key) => (key === 'examples' ? HELLO_EXAMPLES.map(({ value, label }) => ({ value, label })) : [])) satisfies ModuleChoices<z.infer<typeof settings>>;
