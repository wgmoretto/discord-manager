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
 * Placeholder until WGM-18 lands the Prisma client wrapper. The Prisma
 * schema for the host-side tables (tenant_plugin_install,
 * tenant_plugin_config, tenant_plugin_audit) ships in
 * prisma/schema.prisma so the table shape is reviewable today.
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
