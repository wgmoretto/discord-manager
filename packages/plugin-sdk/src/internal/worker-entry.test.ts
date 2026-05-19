import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createPluginWorker } from './worker-entry.js';
import type { HostToWorkerMessage, WorkerToHostMessage } from './ipc.js';
import { PLUGIN_CONTRACT_VERSION } from '../version.js';
import type { Plugin } from '../plugin.js';

interface Bus {
  inbound: HostToWorkerMessage[];
  outbound: WorkerToHostMessage[];
  send(msg: HostToWorkerMessage): void;
  handler: ((msg: HostToWorkerMessage) => void) | null;
}

function makeBus(): {
  bindings: Parameters<typeof createPluginWorker>[1];
  outbound: WorkerToHostMessage[];
  deliver(msg: HostToWorkerMessage): void;
  waitFor<T extends WorkerToHostMessage['kind']>(
    kind: T,
    predicate?: (m: Extract<WorkerToHostMessage, { kind: T }>) => boolean,
  ): Promise<Extract<WorkerToHostMessage, { kind: T }>>;
} {
  const bus: Bus = {
    inbound: [],
    outbound: [],
    handler: null,
    send: (msg) => bus.inbound.push(msg),
  };
  const waiters: Array<(m: WorkerToHostMessage) => boolean> = [];

  const bindings = {
    postMessage(msg: WorkerToHostMessage) {
      bus.outbound.push(msg);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i]!(msg)) waiters.splice(i, 1);
      }
    },
    onMessage(handler: (msg: HostToWorkerMessage) => void) {
      bus.handler = handler;
    },
  };

  return {
    bindings,
    outbound: bus.outbound,
    deliver: (msg) => bus.handler?.(msg),
    waitFor: (kind, predicate) =>
      new Promise((resolve) => {
        for (const m of bus.outbound) {
          if (
            m.kind === kind &&
            (!predicate ||
              predicate(
                m as Extract<WorkerToHostMessage, { kind: typeof kind }>,
              ))
          ) {
            resolve(m as Extract<WorkerToHostMessage, { kind: typeof kind }>);
            return;
          }
        }
        waiters.push((m) => {
          if (
            m.kind === kind &&
            (!predicate ||
              predicate(
                m as Extract<WorkerToHostMessage, { kind: typeof kind }>,
              ))
          ) {
            resolve(m as Extract<WorkerToHostMessage, { kind: typeof kind }>);
            return true;
          }
          return false;
        });
      }),
  };
}

const TENANT = '550e8400-e29b-41d4-a716-446655440000';

function makePlugin(overrides: Partial<Plugin> = {}): Plugin {
  return {
    configSchema: z.object({ channel: z.string() }).strict(),
    install: async () => {},
    configure: async () => {},
    start: async () => {},
    stop: async () => {},
    ...overrides,
  } as Plugin;
}

describe('createPluginWorker', () => {
  it('emits ready after handshake', async () => {
    const bus = makeBus();
    await createPluginWorker(
      {
        pluginId: 'p',
        pluginVersion: '1.0.0',
        contractVersion: PLUGIN_CONTRACT_VERSION,
        bundleHash: 'h',
        bundleSpecifier: 'fake',
        capabilities: [],
      },
      bus.bindings,
      async () => ({ default: makePlugin() }),
    );
    const ready = await bus.waitFor('ready');
    expect(ready.pluginId).toBe('p');
  });

  it('rejects contract version mismatch with a clear error', async () => {
    const bus = makeBus();
    await createPluginWorker(
      {
        pluginId: 'p',
        pluginVersion: '1.0.0',
        contractVersion: '2.0.0',
        bundleHash: 'h',
        bundleSpecifier: 'fake',
        capabilities: [],
      },
      bus.bindings,
      async () => ({ default: makePlugin() }),
    );
    const ack = await bus.waitFor('ack', (m) => !m.ok);
    expect(ack.ok).toBe(false);
    if (!ack.ok) {
      expect(ack.error.name).toBe('PluginContractError');
    }
  });

  it('runs install + configure on tenant.attach (idempotent on re-attach)', async () => {
    const bus = makeBus();
    let installs = 0;
    let configures = 0;
    await createPluginWorker(
      {
        pluginId: 'p',
        pluginVersion: '1.0.0',
        contractVersion: PLUGIN_CONTRACT_VERSION,
        bundleHash: 'h',
        bundleSpecifier: 'fake',
        capabilities: [],
      },
      bus.bindings,
      async () => ({
        default: makePlugin({
          install: async () => {
            installs++;
          },
          configure: async () => {
            configures++;
          },
        }),
      }),
    );
    await bus.waitFor('ready');
    bus.deliver({
      kind: 'tenant.attach',
      tenantId: TENANT,
      config: { channel: '1' },
      pluginVersion: '1.0.0',
    });
    await bus.waitFor('ack', (m) => m.tenantId === TENANT && m.lifecycle === 'install');
    bus.deliver({
      kind: 'tenant.attach',
      tenantId: TENANT,
      config: { channel: '1' },
      pluginVersion: '1.0.0',
    });
    // Second attach should still ack ok, but not re-run install.
    let okCount = 0;
    for (const m of bus.outbound) {
      if (m.kind === 'ack' && m.lifecycle === 'install' && m.ok) okCount++;
    }
    expect(okCount).toBeGreaterThanOrEqual(2);
    expect(installs).toBe(1);
    // configure runs once during first attach; second attach short-circuits.
    expect(configures).toBe(1);
  });

  it('start is idempotent', async () => {
    const bus = makeBus();
    let starts = 0;
    await createPluginWorker(
      {
        pluginId: 'p',
        pluginVersion: '1.0.0',
        contractVersion: PLUGIN_CONTRACT_VERSION,
        bundleHash: 'h',
        bundleSpecifier: 'fake',
        capabilities: [],
      },
      bus.bindings,
      async () => ({
        default: makePlugin({
          start: async () => {
            starts++;
          },
        }),
      }),
    );
    await bus.waitFor('ready');
    bus.deliver({
      kind: 'tenant.attach',
      tenantId: TENANT,
      config: { channel: '1' },
      pluginVersion: '1.0.0',
    });
    await bus.waitFor('ack', (m) => m.tenantId === TENANT && m.lifecycle === 'install');
    bus.deliver({ kind: 'tenant.start', tenantId: TENANT });
    await bus.waitFor('ack', (m) => m.tenantId === TENANT && m.lifecycle === 'start');
    bus.deliver({ kind: 'tenant.start', tenantId: TENANT });
    // Wait microtask flush
    await new Promise((r) => setTimeout(r, 5));
    expect(starts).toBe(1);
  });

  it('rejects discord call when capability is not declared', async () => {
    const bus = makeBus();
    let caught: unknown = null;
    await createPluginWorker(
      {
        pluginId: 'p',
        pluginVersion: '1.0.0',
        contractVersion: PLUGIN_CONTRACT_VERSION,
        bundleHash: 'h',
        bundleSpecifier: 'fake',
        capabilities: [], // <-- no messages.send
      },
      bus.bindings,
      async () => ({
        default: makePlugin({
          onEvent: async (ctx) => {
            try {
              await ctx.discord.messages.send(
                '123456789012345678' as never,
                { content: 'hi' },
              );
            } catch (err) {
              caught = err;
            }
          },
        }),
      }),
    );
    await bus.waitFor('ready');
    bus.deliver({
      kind: 'tenant.attach',
      tenantId: TENANT,
      config: { channel: '1' },
      pluginVersion: '1.0.0',
    });
    await bus.waitFor('ack', (m) => m.tenantId === TENANT && m.lifecycle === 'install');
    bus.deliver({ kind: 'tenant.start', tenantId: TENANT });
    await bus.waitFor('ack', (m) => m.tenantId === TENANT && m.lifecycle === 'start');
    bus.deliver({
      kind: 'tenant.event',
      tenantId: TENANT,
      event: {
        kind: 'member.join',
        member: {
          userId: '1' as never,
          guildId: 'g' as never,
          username: 'u',
          displayName: null,
          roleIds: [],
          joinedAt: null,
        },
      },
    });
    await bus.waitFor('event.handled', (m) => m.tenantId === TENANT);
    expect((caught as Error).name).toBe('CapabilityError');
    // No discord.request must have been emitted.
    expect(bus.outbound.some((m) => m.kind === 'discord.request')).toBe(false);
  });
});
