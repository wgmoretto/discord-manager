import type { PluginCapability } from '../manifest.js';
import type { GatewayEvent } from '../events.js';

/**
 * IPC protocol between the runtime main thread (host) and a plugin worker.
 * Both directions use a single tagged-union shape. All payloads MUST be
 * structured-clone safe (no functions, no class instances).
 */

export interface WorkerHandshakeData {
  readonly pluginId: string;
  readonly pluginVersion: string;
  readonly contractVersion: string;
  readonly bundleHash: string;
  readonly bundleSpecifier: string;
  readonly capabilities: ReadonlyArray<PluginCapability>;
}

export type TenantLifecycle =
  | 'install'
  | 'configure'
  | 'start'
  | 'stop'
  | 'upgrade'
  | 'uninstall';

export type HostToWorkerMessage =
  | { kind: 'tenant.attach'; tenantId: string; config: unknown; pluginVersion: string }
  | { kind: 'tenant.configure'; tenantId: string; oldConfig: unknown; newConfig: unknown }
  | { kind: 'tenant.start'; tenantId: string }
  | { kind: 'tenant.stop'; tenantId: string; reason: string }
  | { kind: 'tenant.uninstall'; tenantId: string }
  | { kind: 'tenant.event'; tenantId: string; event: GatewayEvent }
  | {
      kind: 'discord.response';
      requestId: string;
      ok: true;
      result: unknown;
    }
  | {
      kind: 'discord.response';
      requestId: string;
      ok: false;
      error: { name: string; message: string; details?: unknown };
    }
  | { kind: 'ping' };

export type WorkerToHostMessage =
  | { kind: 'ready'; pluginId: string }
  | {
      kind: 'ack';
      tenantId: string;
      lifecycle: TenantLifecycle;
      ok: true;
    }
  | {
      kind: 'ack';
      tenantId: string;
      lifecycle: TenantLifecycle;
      ok: false;
      error: { name: string; message: string };
    }
  | { kind: 'pong'; ts: number; tenants: number }
  | {
      kind: 'event.handled';
      tenantId: string;
      ok: true;
    }
  | {
      kind: 'event.handled';
      tenantId: string;
      ok: false;
      error: { name: string; message: string };
    }
  | {
      kind: 'discord.request';
      requestId: string;
      tenantId: string;
      capability: PluginCapability;
      method: string;
      args: ReadonlyArray<unknown>;
    }
  | { kind: 'log'; level: 'debug' | 'info' | 'warn' | 'error'; msg: string; fields?: object }
  | { kind: 'metric'; type: 'counter' | 'gauge' | 'histogram'; name: string; labels?: Record<string, string>; value?: number };
