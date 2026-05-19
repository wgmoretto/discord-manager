import { z } from 'zod';

export const DatabaseConfigSchema = z.object({
  url: z.string().url(),
  ssl: z.boolean().default(false),
});

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

export function loadDatabaseConfig(env: NodeJS.ProcessEnv = process.env): DatabaseConfig {
  return DatabaseConfigSchema.parse({
    url: env.DATABASE_URL,
    ssl: env.DATABASE_SSL === 'true',
  });
}

/**
 * Placeholder until WGM-18 lands the Prisma schema and client wrapper.
 * Importers can use the type-shape today; the real implementation will be
 * a Prisma client extended with tenant scoping middleware.
 */
export interface DbClient {
  readonly config: DatabaseConfig;
  ping(): Promise<true>;
}

export function createDbClient(config: DatabaseConfig): DbClient {
  return {
    config,
    async ping() {
      return true;
    },
  };
}
