/**
 * Host-side persistence interface. The MVP uses an in-memory implementation;
 * WGM-18 will land a Prisma-backed version against the schema in
 * packages/db/prisma/schema.prisma (tenant_plugin_install,
 * tenant_plugin_config, tenant_plugin_audit).
 */
export interface TenantPluginInstall {
  readonly tenantId: string;
  readonly pluginId: string;
  readonly pluginVersion: string;
  readonly installedAt: string;
  status: 'installed' | 'paused_crashloop' | 'paused_quarantine' | 'uninstalled';
}

export interface TenantPluginConfig {
  readonly tenantId: string;
  readonly pluginId: string;
  config: unknown;
  updatedAt: string;
}

export interface TenantPluginAudit {
  readonly tenantId: string;
  readonly pluginId: string;
  readonly capability: string;
  readonly method: string;
  readonly status: 'ok' | 'blocked' | 'rate_limited' | 'content_blocked' | 'error';
  readonly reason?: string;
  readonly at: string;
}

export interface HostStore {
  getInstall(tenantId: string, pluginId: string): TenantPluginInstall | null;
  upsertInstall(install: TenantPluginInstall): TenantPluginInstall;
  setInstallStatus(
    tenantId: string,
    pluginId: string,
    status: TenantPluginInstall['status'],
  ): void;
  getConfig(tenantId: string, pluginId: string): TenantPluginConfig | null;
  upsertConfig(cfg: TenantPluginConfig): TenantPluginConfig;
  audit(entry: TenantPluginAudit): void;
  listAudits(filter?: { tenantId?: string; pluginId?: string }): ReadonlyArray<TenantPluginAudit>;
}

export class InMemoryHostStore implements HostStore {
  private installs = new Map<string, TenantPluginInstall>();
  private configs = new Map<string, TenantPluginConfig>();
  private audits: TenantPluginAudit[] = [];

  private key(t: string, p: string): string {
    return `${t}|${p}`;
  }

  getInstall(tenantId: string, pluginId: string): TenantPluginInstall | null {
    return this.installs.get(this.key(tenantId, pluginId)) ?? null;
  }
  upsertInstall(install: TenantPluginInstall): TenantPluginInstall {
    this.installs.set(this.key(install.tenantId, install.pluginId), install);
    return install;
  }
  setInstallStatus(
    tenantId: string,
    pluginId: string,
    status: TenantPluginInstall['status'],
  ): void {
    const cur = this.installs.get(this.key(tenantId, pluginId));
    if (cur) cur.status = status;
  }
  getConfig(tenantId: string, pluginId: string): TenantPluginConfig | null {
    return this.configs.get(this.key(tenantId, pluginId)) ?? null;
  }
  upsertConfig(cfg: TenantPluginConfig): TenantPluginConfig {
    this.configs.set(this.key(cfg.tenantId, cfg.pluginId), cfg);
    return cfg;
  }
  audit(entry: TenantPluginAudit): void {
    this.audits.push(entry);
  }
  listAudits(filter?: { tenantId?: string; pluginId?: string }): ReadonlyArray<TenantPluginAudit> {
    return this.audits.filter(
      (a) =>
        (!filter?.tenantId || a.tenantId === filter.tenantId) &&
        (!filter?.pluginId || a.pluginId === filter.pluginId),
    );
  }
}
