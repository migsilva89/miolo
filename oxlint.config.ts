// Adapted from Orbs (MIT), oxlint.config.ts.
import { preset } from 'oxlint-plugin-arch/preset';

export default {
  ...preset({
    root: import.meta.dirname,
    folders: {
      'apps/service': { console: true },
      'modules': { schemas: false },
      'packages/module-template': { schemas: false },
      'scripts': { console: true },
      'packages/ui': { kit: false, tailwind: false, shadcn: false },
      'apps/web': { tailwind: false, shadcn: false },
    },
  }),
  ignorePatterns: ['references/**', '.agents/**', '.claude/**', '**/.hutch/**', '**/build/**', '**/.cottontail-tmp/**', 'packages/ui/src/components/arc/**', 'apps/web/src/components/brain/hub/**'],
};
