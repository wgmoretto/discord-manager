import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DISCORD_BOT_TOKEN: z.string().min(1).optional(),
  REDIS_URL: z.string().url().optional(),
  SHARD_COUNT: z.coerce.number().int().positive().default(1),
  SHARD_ID: z.coerce.number().int().min(0).default(0),
});

export type RuntimeEnv = z.infer<typeof EnvSchema>;

export function buildEnv(env: NodeJS.ProcessEnv): RuntimeEnv {
  return EnvSchema.parse(env);
}
