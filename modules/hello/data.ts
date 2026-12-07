import { helloInboxCount, helloRead } from './hello.store';
import type settings from './settings';
import type { ModuleData } from '@miolo/module-kit';
import type { z } from 'zod';

export default (({ dataDir, settings: { examples } }) => {
  const { mail, ...store } = helloRead(dataDir);

  return { ...store, mail: { drafts: mail.drafts, inboxCount: helloInboxCount(dataDir) }, hidden: examples };
}) satisfies ModuleData<z.infer<typeof settings>>;
