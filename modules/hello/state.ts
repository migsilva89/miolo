import { helloRead } from './hello.store';
import { helloWaiting } from './hello.utils';
import type settings from './settings';
import type { ModuleState } from '@miolo/module-kit';
import type { z } from 'zod';

export default (({ dataDir, settings: { examples } }) => {
  const waiting = helloWaiting(helloRead(dataDir), examples).length;

  return waiting > 0
    ? { level: 'needs-you', reason: `${waiting} ${waiting === 1 ? 'thing waits' : 'things wait'} for you` }
    : { level: 'calm', reason: 'All clear' };
}) satisfies ModuleState<z.infer<typeof settings>>;
