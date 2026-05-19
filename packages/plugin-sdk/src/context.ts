import type { DiscordCapabilityClient } from './discord-capabilities.js';
import type { PluginId, TenantId } from './ids.js';
import type { Clock, Logger, MetricsClient } from './observability.js';
import type { SchedulerClient } from './scheduler.js';
import type { SecretsClient } from './secrets.js';
import type { StorageClient } from './storage.js';

export type PluginConfig = Record<string, unknown>;

export interface PluginContext<C extends PluginConfig = PluginConfig> {
  readonly tenantId: TenantId;
  readonly pluginId: PluginId;
  readonly pluginVersion: string;
  readonly contractVersion: string;
  readonly config: Readonly<C>;

  readonly discord: DiscordCapabilityClient;
  readonly storage: StorageClient;
  readonly scheduler: SchedulerClient;
  readonly metrics: MetricsClient;
  readonly logger: Logger;
  readonly secrets: SecretsClient;
  readonly clock: Clock;
  readonly abortSignal: AbortSignal;
}
