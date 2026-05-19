import type { z } from 'zod';
import type { PluginConfig, PluginContext } from './context.js';
import type { CommandInteraction, GatewayEvent } from './events.js';

export type StopReason =
  | 'tenant_disabled'
  | 'plugin_upgrade'
  | 'runtime_shutdown'
  | 'crash_restart'
  | 'rate_limit_quarantine'
  | 'config_change_requires_restart';

export interface Plugin<C extends PluginConfig = PluginConfig> {
  /**
   * Zod schema that parses arbitrary JSON into the typed config. The host
   * always runs `configSchema.parse(...)` before `configure` so plugins can
   * rely on the result being shaped exactly like `C` (including defaults).
   */
  readonly configSchema: z.ZodType<C, z.ZodTypeDef, unknown>;

  install?(ctx: PluginContext<C>): Promise<void>;
  configure(ctx: PluginContext<C>, oldConfig: C | null, newConfig: C): Promise<void>;
  start(ctx: PluginContext<C>): Promise<void>;
  onEvent?(ctx: PluginContext<C>, event: GatewayEvent): Promise<void>;
  onCommand?(ctx: PluginContext<C>, cmd: CommandInteraction): Promise<void>;
  onCron?(ctx: PluginContext<C>, jobName: string): Promise<void>;
  stop(ctx: PluginContext<C>, reason: StopReason): Promise<void>;
  upgrade?(
    ctx: PluginContext<C>,
    fromVersion: string,
    toVersion: string,
  ): Promise<void>;
  uninstall?(ctx: PluginContext<C>): Promise<void>;
}
