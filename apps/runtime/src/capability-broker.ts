import {
  CapabilityError,
  ChannelPolicyError,
  ContentBlockedError,
  RateLimitedError,
  type ChannelId,
  type MessagePayload,
  type MessageRef,
  type PluginCapability,
  type PluginManifest,
} from '@discord-manager/plugin-sdk';
import type { ChannelPolicyResolver } from './channel-policy.js';
import type { ContentFilter } from './content-filter.js';
import type { DiscordRest } from './discord-rest.js';
import type { HostStore } from './host-store.js';
import { type RateLimiter } from './rate-limiter.js';

export interface BrokerDeps {
  discord: DiscordRest;
  rateLimiter: RateLimiter;
  contentFilter: ContentFilter;
  channelPolicy: ChannelPolicyResolver;
  hostStore: HostStore;
}

export interface BrokerCall {
  tenantId: string;
  pluginId: string;
  manifest: PluginManifest;
  capability: PluginCapability;
  method: string;
  args: ReadonlyArray<unknown>;
}

/**
 * Single outbound pipeline shared by every plugin. Order is fixed:
 * capability → content-filter → channel-policy → rate-limit → REST → audit.
 * The worker also gates capabilities on its side; this is the
 * defense-in-depth check on the trusted host.
 */
export class CapabilityBroker {
  constructor(private readonly deps: BrokerDeps) {}

  async dispatch(call: BrokerCall): Promise<unknown> {
    const { tenantId, pluginId, manifest, capability, method, args } = call;
    const audit = (
      status: 'ok' | 'blocked' | 'rate_limited' | 'content_blocked' | 'error',
      reason?: string,
    ): void =>
      this.deps.hostStore.audit({
        tenantId,
        pluginId,
        capability,
        method,
        status,
        ...(reason !== undefined && { reason }),
        at: new Date().toISOString(),
      });

    if (!manifest.capabilities.includes(capability)) {
      audit('blocked', 'capability not declared');
      throw new CapabilityError(capability, pluginId);
    }

    if (method === 'messages.send' || method === 'messages.edit') {
      const payload = (method === 'messages.send' ? args[1] : args[1]) as MessagePayload;
      const inspection = this.deps.contentFilter.inspect(payload);
      if (!inspection.allowed) {
        audit('content_blocked', inspection.reason);
        throw new ContentBlockedError(inspection.reason);
      }
    }

    const channelId = extractChannelId(method, args);
    if (channelId !== null) {
      if (!this.deps.channelPolicy.allows(tenantId, pluginId, channelId)) {
        audit('blocked', 'channel policy denied');
        throw new ChannelPolicyError(channelId, pluginId);
      }
    }

    const route = routeFor(method, args);
    const decision = this.deps.rateLimiter.consume(
      { tenantId, pluginId, route },
      manifest.resourceClass,
    );
    if (!decision.ok) {
      audit('rate_limited', `retryAfterMs=${decision.retryAfterMs}`);
      throw new RateLimitedError(decision.retryAfterMs, route);
    }

    try {
      const result = await this.deps.discord.call(capability, method, args, {
        tenantId,
        pluginId,
      });
      audit('ok');
      return result;
    } catch (err) {
      audit('error', err instanceof Error ? err.message : String(err));
      throw err;
    }
  }
}

function extractChannelId(
  method: string,
  args: ReadonlyArray<unknown>,
): string | null {
  switch (method) {
    case 'messages.send':
    case 'messages.fetch':
    case 'channels.fetch':
    case 'voice.join':
      return (args[0] as ChannelId) as unknown as string;
    case 'messages.edit':
    case 'messages.delete':
    case 'reactions.add':
    case 'reactions.remove':
      return (args[0] as MessageRef).channelId as unknown as string;
    default:
      return null;
  }
}

function routeFor(method: string, args: ReadonlyArray<unknown>): string {
  // Bucket lookalike — `channelId` in the route name keeps Discord's
  // per-channel rate-limits separated.
  const ch = extractChannelId(method, args);
  return ch ? `${method}:${ch}` : method;
}
