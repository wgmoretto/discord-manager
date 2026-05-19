/**
 * guildId → tenantId resolver. WGM-18 will replace the in-memory impl with
 * a Postgres-backed lookup.
 */
export interface TenantResolver {
  byGuild(guildId: string): string | null;
}

export class InMemoryTenantResolver implements TenantResolver {
  private readonly map = new Map<string, string>();

  register(guildId: string, tenantId: string): void {
    this.map.set(guildId, tenantId);
  }

  byGuild(guildId: string): string | null {
    return this.map.get(guildId) ?? null;
  }
}
