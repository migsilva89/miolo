import { z } from 'zod';

export default z.object({
  greeting: z.string().default('Hello').meta({ title: 'Greeting' }),
  token: z.string().meta({
    title: 'Example secret',
    secret: true,
    description: 'An example secret, kept in the system store',
  }).optional(),
});
