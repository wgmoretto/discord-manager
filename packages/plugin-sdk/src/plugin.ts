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
  readonly configSchema: z.ZodType<C>;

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
