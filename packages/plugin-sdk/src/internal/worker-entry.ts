import { parentPort, workerData } from 'node:worker_threads';
import { randomUUID } from 'node:crypto';
import type { Plugin, StopReason } from '../plugin.js';
import type { PluginConfig, PluginContext } from '../context.js';
import type { DiscordCapabilityClient, VoiceSession } from '../discord-capabilities.js';
import type {
  Channel,
  GatewayEvent,
  Member,
  Message,
  MessageRef,
} from '../events.js';
import type { Logger, MetricsClient, Clock } from '../observability.js';
import type { SchedulerClient } from '../scheduler.js';
import type { SecretsClient } from '../secrets.js';
import type { StorageClient } from '../storage.js';
import type { PluginCapability } from '../manifest.js';
import type {
  HostToWorkerMessage,
  TenantLifecycle,
  WorkerHandshakeData,
  WorkerToHostMessage,
} from './ipc.js';
import {
  CapabilityError,
  ChannelPolicyError,
  ContentBlockedError,
  NotImplementedError,
  PluginContractError,
  RateLimitedError,
} from '../errors.js';
import { PLUGIN_CONTRACT_VERSION } from '../version.js';
import {
  ChannelId,
  InteractionId,
  MessageId,
  PluginId,
  TenantId,
  UserId,
} from '../ids.js';

interface TenantState<C extends PluginConfig> {
  config: C;
  ctx: PluginContext<C>;
  controller: AbortController;
  started: boolean;
  installed: boolean;
}

interface PendingDiscordCall {
  resolve: (result: unknown) => void;
  reject: (err: Error) => void;
}

const METHOD_TO_CAPABILITY: Record<string, PluginCapability> = {
  'messages.send': 'messages.send',
  'messages.fetch': 'messages.read',
  'messages.edit': 'messages.edit',
  'messages.delete': 'messages.delete',
  'reactions.add': 'reactions.add',
  'reactions.remove': 'reactions.remove',
  'members.fetch': 'members.read',
  'members.kick': 'members.kick',
  'members.ban': 'members.ban',
  'members.addRole': 'members.roles.assign',
  'members.removeRole': 'members.roles.assign',
  'channels.fetch': 'channels.read',
  'channels.create': 'channels.manage',
  'interactions.respond': 'interactions.commands',
  'interactions.defer': 'interactions.components',
  'voice.join': 'voice.join',
};

export interface WorkerHostBindings {
  postMessage(msg: WorkerToHostMessage): void;
  onMessage(handler: (msg: HostToWorkerMessage) => void): void;
}

/**
 * Pure factory — exported for in-process testing. Production code calls
 * {@link bootstrapWorker} which wires this to `parentPort` / `workerData`.
 */
export async function createPluginWorker(
  handshake: WorkerHandshakeData,
  bindings: WorkerHostBindings,
  importBundle: (specifier: string) => Promise<{ default?: Plugin; plugin?: Plugin }>,
): Promise<void> {
  if (handshake.contractVersion !== PLUGIN_CONTRACT_VERSION) {
    bindings.postMessage({
      kind: 'ack',
      tenantId: '*',
      lifecycle: 'install',
      ok: false,
      error: {
        name: 'PluginContractError',
        message: `host contract ${handshake.contractVersion} differs from worker SDK ${PLUGIN_CONTRACT_VERSION}`,
      },
    });
    return;
  }

  let plugin: Plugin | undefined;
  try {
    const mod = await importBundle(handshake.bundleSpecifier);
    plugin = mod.default ?? mod.plugin;
  } catch (err) {
    bindings.postMessage({
      kind: 'ack',
      tenantId: '*',
      lifecycle: 'install',
      ok: false,
      error: { name: errName(err), message: errMessage(err) },
    });
    return;
  }
  if (!plugin) {
    bindings.postMessage({
      kind: 'ack',
      tenantId: '*',
      lifecycle: 'install',
      ok: false,
      error: {
        name: 'PluginContractError',
        message: `plugin bundle "${handshake.bundleSpecifier}" has no default export`,
      },
    });
    return;
  }
  const loadedPlugin = plugin;

  const tenants = new Map<string, TenantState<PluginConfig>>();
  const pending = new Map<string, PendingDiscordCall>();
  const capabilities = new Set<PluginCapability>(handshake.capabilities);

  const send = (msg: WorkerToHostMessage): void => bindings.postMessage(msg);

  const makeLogger = (b: Record<string, unknown>): Logger => ({
    debug: (msg, fields) =>
      send({ kind: 'log', level: 'debug', msg, fields: { ...b, ...fields } }),
    info: (msg, fields) =>
      send({ kind: 'log', level: 'info', msg, fields: { ...b, ...fields } }),
    warn: (msg, fields) =>
      send({ kind: 'log', level: 'warn', msg, fields: { ...b, ...fields } }),
    error: (msg, fields) =>
      send({
        kind: 'log',
        level: 'error',
        msg: msg instanceof Error ? msg.message : msg,
        fields: { ...b, ...fields },
      }),
    child: (extra) => makeLogger({ ...b, ...extra }),
  });

  const metrics: MetricsClient = {
    counter: (name, labels, value) =>
      send({
        kind: 'metric',
        type: 'counter',
        name,
        labels: labels ?? {},
        value: value ?? 1,
      }),
    histogram: (name, labels, value) =>
      send({ kind: 'metric', type: 'histogram', name, labels, value }),
    gauge: (name, labels, value) =>
      send({ kind: 'metric', type: 'gauge', name, labels, value }),
  };

  const clock: Clock = {
    now: () => Date.now(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  };

  const callDiscord = (
    tenantId: string,
    method: string,
    args: ReadonlyArray<unknown>,
  ): Promise<unknown> => {
    const capability = METHOD_TO_CAPABILITY[method];
    if (!capability) {
      return Promise.reject(new NotImplementedError(`discord.${method}`));
    }
    if (!capabilities.has(capability)) {
      return Promise.reject(new CapabilityError(capability, handshake.pluginId));
    }
    const requestId = randomUUID();
    return new Promise((resolve, reject) => {
      pending.set(requestId, { resolve, reject });
      send({
        kind: 'discord.request',
        requestId,
        tenantId,
        capability,
        method,
        args,
      });
    });
  };

  const makeDiscord = (tenantId: string): DiscordCapabilityClient => ({
    messages: {
      send: (channelId, payload) =>
        callDiscord(tenantId, 'messages.send', [channelId, payload]) as Promise<MessageRef>,
      fetch: (channelId, messageId) =>
        callDiscord(tenantId, 'messages.fetch', [channelId, messageId]) as Promise<Message>,
      edit: (ref, payload) =>
        callDiscord(tenantId, 'messages.edit', [ref, payload]) as Promise<MessageRef>,
      delete: (ref) => callDiscord(tenantId, 'messages.delete', [ref]) as Promise<void>,
    },
    reactions: {
      add: (ref, emoji) =>
        callDiscord(tenantId, 'reactions.add', [ref, emoji]) as Promise<void>,
      remove: (ref, emoji, userId) =>
        callDiscord(tenantId, 'reactions.remove', [ref, emoji, userId]) as Promise<void>,
    },
    members: {
      fetch: (userId) =>
        callDiscord(tenantId, 'members.fetch', [userId]) as Promise<Member>,
      kick: (userId, reason) =>
        callDiscord(tenantId, 'members.kick', [userId, reason]) as Promise<void>,
      ban: (userId, opts) =>
        callDiscord(tenantId, 'members.ban', [userId, opts]) as Promise<void>,
      addRole: (userId, roleId) =>
        callDiscord(tenantId, 'members.addRole', [userId, roleId]) as Promise<void>,
      removeRole: (userId, roleId) =>
        callDiscord(tenantId, 'members.removeRole', [userId, roleId]) as Promise<void>,
    },
    channels: {
      fetch: (channelId) =>
        callDiscord(tenantId, 'channels.fetch', [channelId]) as Promise<Channel>,
      create: (opts) =>
        callDiscord(tenantId, 'channels.create', [opts]) as Promise<Channel>,
    },
    interactions: {
      respond: (id, payload) =>
        callDiscord(tenantId, 'interactions.respond', [id, payload]) as Promise<void>,
      defer: (id) =>
        callDiscord(tenantId, 'interactions.defer', [id]) as Promise<void>,
    },
    voice: {
      join: (channelId) =>
        callDiscord(tenantId, 'voice.join', [channelId]) as Promise<VoiceSession>,
    },
  });

  const notImpl = (feature: string) => async (): Promise<never> => {
    throw new NotImplementedError(feature);
  };

  const storage: StorageClient = {
    kv: {
      get: notImpl('storage.kv.get') as never,
      set: notImpl('storage.kv.set') as never,
      delete: notImpl('storage.kv.delete') as never,
      list: notImpl('storage.kv.list') as never,
    },
    sql: {
      query: notImpl('storage.sql.query') as never,
      exec: notImpl('storage.sql.exec') as never,
    },
  };

  const scheduler: SchedulerClient = {
    cron: notImpl('scheduler.cron') as never,
    cancel: notImpl('scheduler.cancel') as never,
  };

  const secrets: SecretsClient = {
    get: async () => null,
    require: notImpl('secrets.require') as never,
  };

  const buildCtx = <C extends PluginConfig>(
    tenantId: string,
    config: C,
    controller: AbortController,
  ): PluginContext<C> => ({
    tenantId: TenantId(tenantId),
    pluginId: PluginId(handshake.pluginId),
    pluginVersion: handshake.pluginVersion,
    contractVersion: PLUGIN_CONTRACT_VERSION,
    config,
    discord: makeDiscord(tenantId),
    storage,
    scheduler,
    metrics,
    logger: makeLogger({ tenantId, pluginId: handshake.pluginId }),
    secrets,
    clock,
    abortSignal: controller.signal,
  });

  const ackOk = (tenantId: string, lifecycle: TenantLifecycle): void =>
    send({ kind: 'ack', tenantId, lifecycle, ok: true });
  const ackErr = (
    tenantId: string,
    lifecycle: TenantLifecycle,
    err: unknown,
  ): void =>
    send({
      kind: 'ack',
      tenantId,
      lifecycle,
      ok: false,
      error: { name: errName(err), message: errMessage(err) },
    });

  const handle = async (msg: HostToWorkerMessage): Promise<void> => {
    switch (msg.kind) {
      case 'ping':
        send({ kind: 'pong', ts: Date.now(), tenants: tenants.size });
        return;

      case 'discord.response': {
        const p = pending.get(msg.requestId);
        if (!p) return;
        pending.delete(msg.requestId);
        if (msg.ok) {
          p.resolve(msg.result);
        } else {
          p.reject(hydrateError(msg.error));
        }
        return;
      }

      case 'tenant.attach': {
        try {
          if (tenants.has(msg.tenantId)) {
            ackOk(msg.tenantId, 'install');
            return;
          }
          const config = loadedPlugin.configSchema.parse(msg.config);
          const controller = new AbortController();
          const ctx = buildCtx(msg.tenantId, config, controller);
          const state: TenantState<PluginConfig> = {
            config,
            ctx,
            controller,
            started: false,
            installed: false,
          };
          tenants.set(msg.tenantId, state);
          if (loadedPlugin.install && !state.installed) {
            await loadedPlugin.install(ctx);
            state.installed = true;
          }
          await loadedPlugin.configure(ctx, null, config);
          ackOk(msg.tenantId, 'install');
        } catch (err) {
          ackErr(msg.tenantId, 'install', err);
        }
        return;
      }

      case 'tenant.configure': {
        const state = tenants.get(msg.tenantId);
        if (!state) {
          ackErr(msg.tenantId, 'configure', new Error('tenant not attached'));
          return;
        }
        try {
          const next = loadedPlugin.configSchema.parse(msg.newConfig);
          await loadedPlugin.configure(
            state.ctx,
            msg.oldConfig as PluginConfig | null,
            next,
          );
          state.config = next;
          (state.ctx as { config: PluginConfig }).config = next;
          ackOk(msg.tenantId, 'configure');
        } catch (err) {
          ackErr(msg.tenantId, 'configure', err);
        }
        return;
      }

      case 'tenant.start': {
        const state = tenants.get(msg.tenantId);
        if (!state) {
          ackErr(msg.tenantId, 'start', new Error('tenant not attached'));
          return;
        }
        try {
          if (state.started) {
            ackOk(msg.tenantId, 'start');
            return;
          }
          await loadedPlugin.start(state.ctx);
          state.started = true;
          ackOk(msg.tenantId, 'start');
        } catch (err) {
          ackErr(msg.tenantId, 'start', err);
        }
        return;
      }

      case 'tenant.stop': {
        const state = tenants.get(msg.tenantId);
        if (!state) {
          ackOk(msg.tenantId, 'stop');
          return;
        }
        try {
          state.controller.abort();
          await loadedPlugin.stop(state.ctx, msg.reason as StopReason);
          state.started = false;
          ackOk(msg.tenantId, 'stop');
        } catch (err) {
          ackErr(msg.tenantId, 'stop', err);
        }
        return;
      }

      case 'tenant.uninstall': {
        const state = tenants.get(msg.tenantId);
        if (!state) {
          ackOk(msg.tenantId, 'uninstall');
          return;
        }
        try {
          if (loadedPlugin.uninstall) await loadedPlugin.uninstall(state.ctx);
          tenants.delete(msg.tenantId);
          ackOk(msg.tenantId, 'uninstall');
        } catch (err) {
          ackErr(msg.tenantId, 'uninstall', err);
        }
        return;
      }

      case 'tenant.event': {
        const state = tenants.get(msg.tenantId);
        if (!state) {
          send({
            kind: 'event.handled',
            tenantId: msg.tenantId,
            ok: false,
            error: { name: 'Error', message: 'tenant not attached' },
          });
          return;
        }
        if (!loadedPlugin.onEvent) {
          send({ kind: 'event.handled', tenantId: msg.tenantId, ok: true });
          return;
        }
        try {
          await loadedPlugin.onEvent(state.ctx, rehydrateEvent(msg.event));
          send({ kind: 'event.handled', tenantId: msg.tenantId, ok: true });
        } catch (err) {
          send({
            kind: 'event.handled',
            tenantId: msg.tenantId,
            ok: false,
            error: { name: errName(err), message: errMessage(err) },
          });
        }
        return;
      }
    }
  };

  bindings.onMessage((msg) => {
    void handle(msg);
  });

  send({ kind: 'ready', pluginId: handshake.pluginId });
}

function rehydrateEvent(event: GatewayEvent): GatewayEvent {
  switch (event.kind) {
    case 'message.delete':
      return {
        ...event,
        messageId: MessageId(event.messageId as unknown as string),
        channelId: ChannelId(event.channelId as unknown as string),
      };
    case 'reaction.add':
    case 'reaction.remove':
      return { ...event, userId: UserId(event.userId as unknown as string) };
    case 'member.leave':
      return { ...event, userId: UserId(event.userId as unknown as string) };
    case 'voice.state':
      return {
        ...event,
        userId: UserId(event.userId as unknown as string),
        channelId: event.channelId
          ? ChannelId(event.channelId as unknown as string)
          : null,
      };
    case 'interaction.command':
      return {
        ...event,
        interaction: {
          ...event.interaction,
          id: InteractionId(event.interaction.id as unknown as string),
          channelId: ChannelId(event.interaction.channelId as unknown as string),
          userId: UserId(event.interaction.userId as unknown as string),
        },
      };
    case 'interaction.component':
      return {
        ...event,
        interaction: {
          ...event.interaction,
          id: InteractionId(event.interaction.id as unknown as string),
          channelId: ChannelId(event.interaction.channelId as unknown as string),
          userId: UserId(event.interaction.userId as unknown as string),
        },
      };
    default:
      return event;
  }
}

function hydrateError(detail: { name: string; message: string }): Error {
  switch (detail.name) {
    case 'CapabilityError':
      return new CapabilityError('unknown', 'unknown');
    case 'ContentBlockedError':
      return new ContentBlockedError(detail.message);
    case 'RateLimitedError':
      return new RateLimitedError(0, 'unknown');
    case 'ChannelPolicyError':
      return new ChannelPolicyError('unknown', 'unknown');
    case 'NotImplementedError':
      return new NotImplementedError(detail.message);
    case 'PluginContractError':
      return new PluginContractError(detail.message);
    default: {
      const err = new Error(detail.message);
      err.name = detail.name;
      return err;
    }
  }
}

function errName(err: unknown): string {
  return err instanceof Error ? err.name : 'Error';
}
function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function bootstrapWorker(): Promise<void> {
  if (!parentPort) return;
  const port = parentPort;
  const handshake = workerData as WorkerHandshakeData;
  await createPluginWorker(
    handshake,
    {
      postMessage: (msg) => port.postMessage(msg),
      onMessage: (handler) =>
        port.on('message', (msg: HostToWorkerMessage) => handler(msg)),
    },
    (specifier) =>
      import(specifier) as Promise<{ default?: Plugin; plugin?: Plugin }>,
  );
}

if (parentPort) {
  void bootstrapWorker();
}
