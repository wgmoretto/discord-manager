import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((s) => s.split(',').map((p) => p.trim()).filter(Boolean)),
  DATABASE_URL: z.string().url().optional(),
  REDIS_URL: z.string().url().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function buildEnv(env: NodeJS.ProcessEnv): AppEnv {
  return EnvSchema.parse(env);
}
