import { describe, expect, it } from 'vitest';
import {
  CapabilityError,
  ChannelPolicyError,
  ContentBlockedError,
  PluginManifestSchema,
  RateLimitedError,
} from '@discord-manager/plugin-sdk';
import { CapabilityBroker } from './capability-broker.js';
import { InMemoryChannelPolicy } from './channel-policy.js';
import { AllowlistContentFilter } from './content-filter.js';
import { FakeDiscordRest } from './discord-rest.js';
import { InMemoryHostStore } from './host-store.js';
import { RateLimiter } from './rate-limiter.js';

const TENANT = 'tenant-A';
const CHANNEL = '123456789012345678';

function manifest(capabilities: ReadonlyArray<string>): ReturnType<typeof PluginManifestSchema.parse> {
  return PluginManifestSchema.parse({
    id: 'demo',
    name: 'Demo',
    version: '1.0.0',
    contract: '^1.0.0',
    description: '',
    author: 'WGM',
    capabilities,
    resourceClass: 'medium',
  });
}

function makeBroker(opts?: {
  blocklist?: string[];
  allowedChannels?: string[];
  rateLimiter?: RateLimiter;
}): {
  broker: CapabilityBroker;
  discord: FakeDiscordRest;
  store: InMemoryHostStore;
} {
  const discord = new FakeDiscordRest();
  const store = new InMemoryHostStore();
  const policy = new InMemoryChannelPolicy();
  for (const ch of opts?.allowedChannels ?? [CHANNEL]) {
    policy.allow(TENANT, 'demo', ch);
  }
  const broker = new CapabilityBroker({
    discord,
    rateLimiter: opts?.rateLimiter ?? new RateLimiter(),
    contentFilter: new AllowlistContentFilter(opts?.blocklist ?? []),
    channelPolicy: policy,
    hostStore: store,
  });
  return { broker, discord, store };
}

describe('CapabilityBroker', () => {
  it('rejects capability not declared', async () => {
    const { broker, discord, store } = makeBroker();
    await expect(
      broker.dispatch({
        tenantId: TENANT,
        pluginId: 'demo',
        manifest: manifest([]),
        capability: 'messages.send',
        method: 'messages.send',
        args: [CHANNEL, { content: 'hi' }],
      }),
    ).rejects.toBeInstanceOf(CapabilityError);
    expect(discord.calls).toHaveLength(0);
    const audits = store.listAudits();
    expect(audits[0]?.status).toBe('blocked');
  });

  it('rejects channel not allowed by tenant policy', async () => {
    const { broker, discord } = makeBroker({ allowedChannels: [] });
    await expect(
      broker.dispatch({
        tenantId: TENANT,
        pluginId: 'demo',
        manifest: manifest(['messages.send']),
        capability: 'messages.send',
        method: 'messages.send',
        args: [CHANNEL, { content: 'hi' }],
      }),
    ).rejects.toBeInstanceOf(ChannelPolicyError);
    expect(discord.calls).toHaveLength(0);
  });

  it('rejects blocked content', async () => {
    const { broker, discord } = makeBroker({ blocklist: ['shibboleth'] });
    await expect(
      broker.dispatch({
        tenantId: TENANT,
        pluginId: 'demo',
        manifest: manifest(['messages.send']),
        capability: 'messages.send',
        method: 'messages.send',
        args: [CHANNEL, { content: 'a Shibboleth message' }],
      }),
    ).rejects.toBeInstanceOf(ContentBlockedError);
    expect(discord.calls).toHaveLength(0);
  });

  it('rate-limits with backoff', async () => {
    const t = 0;
    const rl = new RateLimiter(() => t);
    const { broker } = makeBroker({ rateLimiter: rl });
    // medium resourceClass capacity is 200, well above 5 calls — switch to a fresh manifest with nano.
    const m = PluginManifestSchema.parse({
      id: 'demo',
      name: 'Demo',
      version: '1.0.0',
      contract: '^1.0.0',
      description: '',
      author: 'WGM',
      capabilities: ['messages.send'],
      resourceClass: 'nano',
    });
    for (let i = 0; i < 5; i++) {
      await broker.dispatch({
        tenantId: TENANT,
        pluginId: 'demo',
        manifest: m,
        capability: 'messages.send',
        method: 'messages.send',
        args: [CHANNEL, { content: 'msg' }],
      });
    }
    await expect(
      broker.dispatch({
        tenantId: TENANT,
        pluginId: 'demo',
        manifest: m,
        capability: 'messages.send',
        method: 'messages.send',
        args: [CHANNEL, { content: 'over' }],
      }),
    ).rejects.toBeInstanceOf(RateLimitedError);
  });

  it('passes through to Discord and audits ok on success', async () => {
    const { broker, discord, store } = makeBroker();
    const ref = (await broker.dispatch({
      tenantId: TENANT,
      pluginId: 'demo',
      manifest: manifest(['messages.send']),
      capability: 'messages.send',
      method: 'messages.send',
      args: [CHANNEL, { content: 'hello' }],
    })) as { channelId: string; messageId: string };
    expect(discord.calls).toHaveLength(1);
    expect(ref.channelId).toBe(CHANNEL);
    expect(store.listAudits().at(-1)?.status).toBe('ok');
  });
});
