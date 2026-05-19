declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type TenantId = Brand<string, 'TenantId'>;
export type PluginId = Brand<string, 'PluginId'>;
export type ChannelId = Brand<string, 'ChannelId'>;
export type UserId = Brand<string, 'UserId'>;
export type RoleId = Brand<string, 'RoleId'>;
export type MessageId = Brand<string, 'MessageId'>;
export type InteractionId = Brand<string, 'InteractionId'>;
export type GuildId = Brand<string, 'GuildId'>;

export const TenantId = (value: string): TenantId => value as TenantId;
export const PluginId = (value: string): PluginId => value as PluginId;
export const ChannelId = (value: string): ChannelId => value as ChannelId;
export const UserId = (value: string): UserId => value as UserId;
export const RoleId = (value: string): RoleId => value as RoleId;
export const MessageId = (value: string): MessageId => value as MessageId;
export const InteractionId = (value: string): InteractionId => value as InteractionId;
export const GuildId = (value: string): GuildId => value as GuildId;
