import { z } from 'zod';

export const loginRequestSchema = z
  .object({
    username: z.string().meta({ description: 'Username (operator sign-in only).' }),
    password: z.string().meta({ description: 'Password (operator sign-in only).' }),
  })
  .meta({ id: 'LoginRequest' });
