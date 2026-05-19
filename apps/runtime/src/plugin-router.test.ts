import { describe, expect, it, vi } from 'vitest';
import {
  PluginManifestSchema,
  type GatewayEvent,
  type PluginManifest,
} from '@discord-manager/plugin-sdk';
import { InMemoryChannelPolicy } from './channel-policy.js';
import { InMemoryTenantResolver } from './tenant-resolver.js';
import { PluginRouter } from './plugin-router.js';
import type { PluginHost } from './plugin-host.js';

const TENANT = '550e8400-e29b-41d4-a716-446655440000';
const GUILD = '111111111111111111';
const CHANNEL = '123456789012345678';

function manifestFor(
  id: string,
  intents: PluginManifest['intents'],
): PluginManifest {
  return PluginManifestSchema.parse({
    id,
    name: id,
    version: '1.0.0',
    contract: '^1.0.0',
    description: '',
    author: 'WGM',
    intents,
    capabilities: ['messages.send'],
  });
}

function fakeHost(): PluginHost {
  const dispatched: Array<{ pluginId: string; event: GatewayEvent }> = [];
  return {
    dispatchEvent(pluginId: string, _tenantId: string, event: GatewayEvent) {
      dispatched.push({ pluginId, event });
    },
    _calls: dispatched,
  } as unknown as PluginHost & { _calls: typeof dispatched };
}

describe('PluginRouter', () => {
  it('drops event when guild has no tenant', () => {
    const host = fakeHost();
    const r = new PluginRouter(
      host,
      new InMemoryTenantResolver(),
      new InMemoryChannelPolicy(),
    );
    const delivered = r.route(GUILD, {
      kind: 'member.join',
      member: {
        userId: '1' as never,
        guildId: GUILD as never,
        username: 'u',
        displayName: null,
        roleIds: [],
        joinedAt: null,
      },
    });
    expect(delivered).toHaveLength(0);
  });

  it('drops event when plugin lacks the required intent', () => {
    const host = fakeHost();
    const tenants = new InMemoryTenantResolver();
    tenants.register(GUILD, TENANT);
    const policy = new InMemoryChannelPolicy();
    const r = new PluginRouter(host, tenants, policy);
    r.register('plug', TENANT, manifestFor('plug', ['Guilds']));
    const delivered = r.route(GUILD, {
      kind: 'member.join',
      member: {
        userId: '1' as never,
        guildId: GUILD as never,
        username: 'u',
        displayName: null,
        roleIds: [],
        joinedAt: null,
      },
    });
    expect(delivered).toHaveLength(0);
  });

  it('drops message events when channel policy denies', () => {
    const host = fakeHost();
    const tenants = new InMemoryTenantResolver();
    tenants.register(GUILD, TENANT);
    const policy = new InMemoryChannelPolicy();
    const r = new PluginRouter(host, tenants, policy);
    r.register('plug', TENANT, manifestFor('plug', ['GuildMessages']));
    const delivered = r.route(GUILD, {
      kind: 'message.create',
      message: {
        id: 'm' as never,
        channelId: CHANNEL as never,
        authorId: 'u' as never,
        content: 'hi',
        createdAt: new Date().toISOString(),
        editedAt: null,
      },
    });
    expect(delivered).toHaveLength(0);
  });

  it('dispatches when intent + policy allow', () => {
    const host = fakeHost() as PluginHost & { _calls: Array<{ pluginId: string; event: GatewayEvent }> };
    const dispatchSpy = vi.spyOn(host, 'dispatchEvent');
    const tenants = new InMemoryTenantResolver();
    tenants.register(GUILD, TENANT);
    const policy = new InMemoryChannelPolicy();
    policy.allow(TENANT, 'plug', CHANNEL);
    const r = new PluginRouter(host, tenants, policy);
    r.register('plug', TENANT, manifestFor('plug', ['GuildMessages']));
    const delivered = r.route(GUILD, {
      kind: 'message.create',
      message: {
        id: 'm' as never,
        channelId: CHANNEL as never,
        authorId: 'u' as never,
        content: 'hi',
        createdAt: new Date().toISOString(),
        editedAt: null,
      },
    });
    expect(delivered.map((d) => d.pluginId)).toEqual(['plug']);
    expect(dispatchSpy).toHaveBeenCalledOnce();
  });
});
