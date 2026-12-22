import { z } from 'zod';
import { AppEnvSchema } from './env.js';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  version: z.string(),
  env: AppEnvSchema,
  db: z.enum(['up', 'down']),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
