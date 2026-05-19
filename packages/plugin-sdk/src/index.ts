export { PLUGIN_CONTRACT_VERSION, type PluginContractVersion } from './version.js';

export type { Plugin, StopReason } from './plugin.js';
export type { PluginConfig, PluginContext } from './context.js';

export {
  PluginManifestSchema,
  PluginIntentSchema,
  PluginCapabilitySchema,
  PluginResourceClassSchema,
  PluginCommandSchema,
  definePluginManifest,
} from './manifest.js';
export type {
  PluginManifest,
  PluginIntent,
  PluginCapability,
  PluginResourceClass,
  PluginCommand,
} from './manifest.js';

export type {
  GatewayEvent,
  GatewayEventKind,
  MessageDTO,
  MemberDTO,
  MessageRef,
  Emoji,
  Member,
  Message,
  Channel,
  CommandInteraction,
  ComponentInteraction,
} from './events.js';

export type {
  TenantId,
  PluginId,
  ChannelId,
  UserId,
  RoleId,
  MessageId,
  InteractionId,
  GuildId,
} from './ids.js';
export {
  TenantId as toTenantId,
  PluginId as toPluginId,
  ChannelId as toChannelId,
  UserId as toUserId,
  RoleId as toRoleId,
  MessageId as toMessageId,
  InteractionId as toInteractionId,
  GuildId as toGuildId,
} from './ids.js';

export type {
  DiscordCapabilityClient,
  MessagePayload,
  BanOptions,
  ChannelCreateOptions,
  InteractionResponse,
  VoiceSession,
} from './discord-capabilities.js';

export type { StorageClient, KvClient, KvPage, PluginSqlClient } from './storage.js';
export type { SchedulerClient } from './scheduler.js';
export type { MetricsClient, Logger, Clock } from './observability.js';
export type { SecretsClient } from './secrets.js';

export {
  CapabilityError,
  ContentBlockedError,
  RateLimitedError,
  ChannelPolicyError,
  PluginContractError,
  NotImplementedError,
} from './errors.js';
