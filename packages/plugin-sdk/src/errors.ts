import type { PluginCapability } from './manifest.js';

export class PluginContractError extends Error {
  override readonly name = 'PluginContractError';
  constructor(
    message: string,
    readonly details: {
      readonly pluginId?: string;
      readonly required?: string;
      readonly actual?: string;
    } = {},
  ) {
    super(message);
  }
}

export class CapabilityError extends Error {
  override readonly name = 'CapabilityError';
  constructor(
    readonly capability: PluginCapability | string,
    readonly pluginId: string,
  ) {
    super(`capability "${capability}" not declared by plugin "${pluginId}"`);
  }
}

export class ContentBlockedError extends Error {
  override readonly name = 'ContentBlockedError';
  constructor(readonly reason: string) {
    super(`content blocked: ${reason}`);
  }
}

export class RateLimitedError extends Error {
  override readonly name = 'RateLimitedError';
  constructor(readonly retryAfterMs: number, readonly route: string) {
    super(`rate-limited on "${route}", retry after ${retryAfterMs}ms`);
  }
}

export class ChannelPolicyError extends Error {
  override readonly name = 'ChannelPolicyError';
  constructor(readonly channelId: string, readonly pluginId: string) {
    super(`channel "${channelId}" is not permitted for plugin "${pluginId}"`);
  }
}

export class NotImplementedError extends Error {
  override readonly name = 'NotImplementedError';
  constructor(feature: string) {
    super(`${feature} is not implemented in plugin contract v1.0.0`);
  }
}
