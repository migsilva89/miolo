import { z } from 'zod';

export default z.object({
  examples: z.array(z.string()).default([]).meta({
    title: 'Examples',
    choices: true,
    description: 'Untick an example to leave its tab out of the tour',
  }),
});
