import { z } from 'zod';
import type settings from './settings';
import type { ModuleTool, ModuleTools } from '@miolo/module-kit';

const templateGreetingInput = z.object({});

const templateGreeting = {
  name: 'template_greeting',
  description: 'Read the greeting set in this space\'s settings.',
  input: templateGreetingInput,
  run: (_input, { settings: { greeting }, label }) => ({
    kind: 'greeting',
    data: { greeting, label },
    text: `${label} says "${greeting}".`,
  }),
} satisfies ModuleTool<z.infer<typeof settings>, typeof templateGreetingInput>;

export default [templateGreeting] satisfies ModuleTools<z.infer<typeof settings>>;
