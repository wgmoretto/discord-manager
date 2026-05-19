import { createHash } from 'node:crypto';
import {
  PLUGIN_CONTRACT_VERSION,
  PluginContractError,
  PluginManifestSchema,
  type GatewayEvent,
  type Plugin,
  type PluginManifest,
  type StopReason,
} from '@discord-manager/plugin-sdk';
import type {
  HostToWorkerMessage,
  TenantLifecycle,
  WorkerHandshakeData,
  WorkerToHostMessage,
} from '@discord-manager/plugin-sdk/internal/ipc';
import { createLogger, type AppLogger } from '@discord-manager/core';
import type { CapabilityBroker } from './capability-broker.js';
import { contractSatisfies } from './contract-semver.js';
import type { HostStore } from './host-store.js';
import { inProcessHandle, spawnWorkerThread, type WorkerHandle } from './worker-handle.js';

export interface LoadedPluginDescriptor {
  manifest: PluginManifest;
  /** Absolute path or module specifier the worker dynamic-imports. */
  bundleSpecifier: string;
  /** Optional in-process loader (tests). */
  importBundle?: (specifier: string) => Promise<{ default?: Plugin; plugin?: Plugin }>;
}

export interface PluginHostOptions {
  broker: CapabilityBroker;
  store: HostStore;
  logger?: AppLogger;
  /** When true, plugins run in-process — no worker_thread. */
  inProcess?: boolean;
  /** Heartbeat tuning. Defaults match the design doc. */
  heartbeatIntervalMs?: number;
  heartbeatTimeoutMs?: number;
  /** Crash-loop tuning. */
  crashWindowMs?: number;
  crashLimitInWindow?: number;
  /** Test seam: replace setTimeout / setInterval. */
  scheduler?: {
    setInterval(handler: () => void, ms: number): NodeJS.Timeout;
    clearInterval(handle: NodeJS.Timeout): void;
    setTimeout(handler: () => void, ms: number): NodeJS.Timeout;
    clearTimeout(handle: NodeJS.Timeout): void;
  };
}

interface PluginRuntimeState {
  descriptor: LoadedPluginDescriptor;
  handle: WorkerHandle;
  handshake: WorkerHandshakeData;
  ready: Promise<void>;
  resolveReady: () => void;
  rejectReady: (err: Error) => void;
  pendingAcks: Map<string, AckEntry[]>;
  tenants: Set<string>;
  heartbeatTimer: NodeJS.Timeout | null;
  lastPongAt: number;
  crashTimestamps: number[];
  status: 'starting' | 'ready' | 'paused_crashloop';
}

interface AckEntry {
  resolve: () => void;
  reject: (err: Error) => void;
}

export class PluginHost {
  private readonly logger: AppLogger;
  private readonly plugins = new Map<string, PluginRuntimeState>();
  private stopped = false;

  constructor(private readonly opts: PluginHostOptions) {
    this.logger = opts.logger ?? createLogger({ service: 'plugin-host' });
  }

  private scheduler(): NonNullable<PluginHostOptions['scheduler']> {
    return (
      this.opts.scheduler ?? {
        setInterval: (h, ms) => setInterval(h, ms),
        clearInterval: (h) => clearInterval(h),
        setTimeout: (h, ms) => setTimeout(h, ms),
        clearTimeout: (h) => clearTimeout(h),
      }
    );
  }

  async loadPlugin(descriptor: LoadedPluginDescriptor): Promise<void> {
    // Validate manifest shape — defends against hand-rolled manifests.
    const manifest = PluginManifestSchema.parse(descriptor.manifest);

    const compat = contractSatisfies(manifest.contract, PLUGIN_CONTRACT_VERSION);
    if (!compat.ok) {
      throw new PluginContractError(
        `plugin "${manifest.id}" rejected: ${compat.reason}`,
        {
          pluginId: manifest.id,
          required: manifest.contract,
          actual: PLUGIN_CONTRACT_VERSION,
        },
      );
    }

    if (this.plugins.has(manifest.id)) {
      this.logger.warn(
        { pluginId: manifest.id },
        'plugin already loaded — no-op',
      );
      return;
    }

    const handshake: WorkerHandshakeData = {
      pluginId: manifest.id,
      pluginVersion: manifest.version,
      contractVersion: PLUGIN_CONTRACT_VERSION,
      bundleHash: hashSpecifier(descriptor.bundleSpecifier),
      bundleSpecifier: descriptor.bundleSpecifier,
      capabilities: manifest.capabilities,
    };

    const state = this.spawnRuntime(descriptor, manifest, handshake);
    this.plugins.set(manifest.id, state);
    await state.ready;
  }

  private spawnRuntime(
    descriptor: LoadedPluginDescriptor,
    manifest: PluginManifest,
    handshake: WorkerHandshakeData,
  ): PluginRuntimeState {
    let resolveReady!: () => void;
    let rejectReady!: (err: Error) => void;
    const ready = new Promise<void>((res, rej) => {
      resolveReady = res;
      rejectReady = rej;
    });

    const handle =
      this.opts.inProcess && descriptor.importBundle
        ? inProcessHandle(handshake, { importBundle: descriptor.importBundle })
        : spawnWorkerThread(handshake, manifest.resourceClass);

    const state: PluginRuntimeState = {
      descriptor,
      handle,
      handshake,
      ready,
      resolveReady,
      rejectReady,
      pendingAcks: new Map(),
      tenants: new Set(),
      heartbeatTimer: null,
      lastPongAt: Date.now(),
      crashTimestamps: [],
      status: 'starting',
    };

    handle.onMessage((msg) => this.onWorkerMessage(state, msg));
    handle.onExit((code, reason) => this.onWorkerExit(state, code, reason));
    this.startHeartbeat(state);
    return state;
  }

  private startHeartbeat(state: PluginRuntimeState): void {
    const sched = this.scheduler();
    const interval = this.opts.heartbeatIntervalMs ?? 5_000;
    const timeout = this.opts.heartbeatTimeoutMs ?? 15_000;
    const tick = (): void => {
      state.handle.postMessage({ kind: 'ping' });
      if (Date.now() - state.lastPongAt > timeout) {
        this.logger.warn(
          { pluginId: state.handshake.pluginId },
          'worker missed heartbeat — terminating',
        );
        void state.handle.terminate();
      }
    };
    state.heartbeatTimer = sched.setInterval(tick, interval);
  }

  private stopHeartbeat(state: PluginRuntimeState): void {
    if (state.heartbeatTimer) {
      this.scheduler().clearInterval(state.heartbeatTimer);
      state.heartbeatTimer = null;
    }
  }

  private onWorkerMessage(state: PluginRuntimeState, msg: WorkerToHostMessage): void {
    switch (msg.kind) {
      case 'ready':
        state.status = 'ready';
        state.lastPongAt = Date.now();
        state.resolveReady();
        return;
      case 'pong':
        state.lastPongAt = Date.now();
        return;
      case 'log': {
        const lvl = msg.level;
        this.logger[lvl](
          { ...msg.fields, pluginId: state.handshake.pluginId },
          msg.msg,
        );
        return;
      }
      case 'metric':
        // Metrics sink lands in WGM-XX (observability). MVP: drop.
        return;
      case 'ack': {
        const key = ackKey(msg.tenantId, msg.lifecycle);
        const queue = state.pendingAcks.get(key);
        const entry = queue?.shift();
        if (queue && queue.length === 0) state.pendingAcks.delete(key);
        if (!entry) return;
        if (msg.ok) {
          entry.resolve();
        } else {
          entry.reject(toError(msg.error));
        }
        return;
      }
      case 'event.handled':
        // Fire-and-forget for now; latency metrics could land in WGM-XX.
        return;
      case 'discord.request':
        void this.handleDiscordRequest(state, msg);
        return;
    }
  }

  private async handleDiscordRequest(
    state: PluginRuntimeState,
    msg: Extract<WorkerToHostMessage, { kind: 'discord.request' }>,
  ): Promise<void> {
    try {
      const result = await this.opts.broker.dispatch({
        tenantId: msg.tenantId,
        pluginId: state.handshake.pluginId,
        manifest: state.descriptor.manifest,
        capability: msg.capability,
        method: msg.method,
        args: msg.args,
      });
      state.handle.postMessage({
        kind: 'discord.response',
        requestId: msg.requestId,
        ok: true,
        result,
      });
    } catch (err) {
      state.handle.postMessage({
        kind: 'discord.response',
        requestId: msg.requestId,
        ok: false,
        error: {
          name: err instanceof Error ? err.name : 'Error',
          message: err instanceof Error ? err.message : String(err),
        },
      });
    }
  }

  private onWorkerExit(
    state: PluginRuntimeState,
    code: number,
    reason?: Error,
  ): void {
    this.stopHeartbeat(state);
    if (this.stopped) return;
    if (state.status === 'paused_crashloop') return;

    this.logger.warn(
      { pluginId: state.handshake.pluginId, code, err: reason?.message },
      'plugin worker exited',
    );
    for (const queue of state.pendingAcks.values()) {
      for (const entry of queue) entry.reject(new Error('worker exited before ack'));
    }
    state.pendingAcks.clear();

    const now = Date.now();
    const window = this.opts.crashWindowMs ?? 60_000;
    const limit = this.opts.crashLimitInWindow ?? 5;
    state.crashTimestamps = state.crashTimestamps.filter((t) => now - t < window);
    state.crashTimestamps.push(now);
    if (state.crashTimestamps.length >= limit) {
      state.status = 'paused_crashloop';
      this.opts.store.setInstallStatus(
        '*',
        state.handshake.pluginId,
        'paused_crashloop',
      );
      this.logger.error(
        { pluginId: state.handshake.pluginId },
        'plugin paused_crashloop (>=5 failures in window)',
      );
      return;
    }

    const attempt = state.crashTimestamps.length;
    const delay = Math.min(32_000, 1_000 * 2 ** (attempt - 1));
    this.scheduler().setTimeout(() => {
      if (this.stopped || this.plugins.get(state.handshake.pluginId) !== state) {
        return;
      }
      this.restart(state);
    }, delay);
  }

  private restart(state: PluginRuntimeState): void {
    this.logger.info(
      { pluginId: state.handshake.pluginId },
      'restarting plugin worker',
    );
    const oldTenants = Array.from(state.tenants);
    const fresh = this.spawnRuntime(
      state.descriptor,
      state.descriptor.manifest,
      state.handshake,
    );
    fresh.crashTimestamps = state.crashTimestamps;
    this.plugins.set(state.handshake.pluginId, fresh);
    void fresh.ready.then(() => {
      for (const tenantId of oldTenants) {
        const cfg = this.opts.store.getConfig(tenantId, state.handshake.pluginId);
        if (!cfg) continue;
        void this.installTenant(state.handshake.pluginId, tenantId, cfg.config).then(
          () => this.startTenant(state.handshake.pluginId, tenantId),
        );
      }
    });
  }

  private sendWithAck(
    state: PluginRuntimeState,
    msg: HostToWorkerMessage & { tenantId: string },
    lifecycle: TenantLifecycle,
  ): Promise<void> {
    const key = ackKey(msg.tenantId, lifecycle);
    return new Promise((resolve, reject) => {
      let queue = state.pendingAcks.get(key);
      if (!queue) {
        queue = [];
        state.pendingAcks.set(key, queue);
      }
      queue.push({ resolve, reject });
      state.handle.postMessage(msg);
    });
  }

  async installTenant(pluginId: string, tenantId: string, config: unknown): Promise<void> {
    const state = this.requirePlugin(pluginId);
    await state.ready;
    state.tenants.add(tenantId);
    this.opts.store.upsertInstall({
      tenantId,
      pluginId,
      pluginVersion: state.handshake.pluginVersion,
      installedAt: new Date().toISOString(),
      status: 'installed',
    });
    this.opts.store.upsertConfig({
      tenantId,
      pluginId,
      config,
      updatedAt: new Date().toISOString(),
    });
    await this.sendWithAck(
      state,
      {
        kind: 'tenant.attach',
        tenantId,
        config,
        pluginVersion: state.handshake.pluginVersion,
      },
      'install',
    );
  }

  async startTenant(pluginId: string, tenantId: string): Promise<void> {
    const state = this.requirePlugin(pluginId);
    await this.sendWithAck(
      state,
      { kind: 'tenant.start', tenantId },
      'start',
    );
  }

  async stopTenant(pluginId: string, tenantId: string, reason: StopReason): Promise<void> {
    const state = this.requirePlugin(pluginId);
    await this.sendWithAck(
      state,
      { kind: 'tenant.stop', tenantId, reason },
      'stop',
    );
  }

  async uninstallTenant(pluginId: string, tenantId: string): Promise<void> {
    const state = this.requirePlugin(pluginId);
    await this.sendWithAck(
      state,
      { kind: 'tenant.uninstall', tenantId },
      'uninstall',
    );
    state.tenants.delete(tenantId);
    this.opts.store.setInstallStatus(tenantId, pluginId, 'uninstalled');
  }

  dispatchEvent(pluginId: string, tenantId: string, event: GatewayEvent): void {
    const state = this.plugins.get(pluginId);
    if (!state || state.status === 'paused_crashloop') return;
    if (!state.tenants.has(tenantId)) return;
    state.handle.postMessage({ kind: 'tenant.event', tenantId, event });
  }

  pluginIds(): ReadonlyArray<string> {
    return Array.from(this.plugins.keys());
  }

  pluginStatus(pluginId: string): 'starting' | 'ready' | 'paused_crashloop' | 'unknown' {
    return this.plugins.get(pluginId)?.status ?? 'unknown';
  }

  /** Tenants currently attached to a loaded plugin (for tests / introspection). */
  tenantsOf(pluginId: string): ReadonlyArray<string> {
    return Array.from(this.plugins.get(pluginId)?.tenants ?? []);
  }

  async shutdown(): Promise<void> {
    this.stopped = true;
    for (const state of this.plugins.values()) {
      this.stopHeartbeat(state);
      await state.handle.terminate();
    }
    this.plugins.clear();
  }

  private requirePlugin(pluginId: string): PluginRuntimeState {
    const state = this.plugins.get(pluginId);
    if (!state) {
      throw new PluginContractError(`plugin "${pluginId}" not loaded`, { pluginId });
    }
    if (state.status === 'paused_crashloop') {
      throw new PluginContractError(`plugin "${pluginId}" paused_crashloop`, {
        pluginId,
      });
    }
    return state;
  }
}

function ackKey(tenantId: string, lifecycle: TenantLifecycle): string {
  return `${lifecycle}|${tenantId}`;
}

function toError(detail: { name: string; message: string }): Error {
  const err = new Error(detail.message);
  err.name = detail.name;
  return err;
}

function hashSpecifier(spec: string): string {
  return createHash('sha256').update(spec).digest('hex').slice(0, 16);
}
