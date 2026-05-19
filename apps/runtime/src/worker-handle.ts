import { Worker, type ResourceLimits } from 'node:worker_threads';
import { WORKER_ENTRY_PATH } from '@discord-manager/plugin-sdk/worker';
import type {
  HostToWorkerMessage,
  WorkerHandshakeData,
  WorkerToHostMessage,
} from '@discord-manager/plugin-sdk/internal/ipc';
import type { Plugin } from '@discord-manager/plugin-sdk';
import { createPluginWorker } from '@discord-manager/plugin-sdk/internal/worker-entry';

/**
 * Abstract worker boundary. Both `worker_thread`-backed and in-process
 * implementations satisfy this shape so the host code remains testable.
 */
export interface WorkerHandle {
  postMessage(msg: HostToWorkerMessage): void;
  onMessage(handler: (msg: WorkerToHostMessage) => void): void;
  onExit(handler: (code: number, reason?: Error) => void): void;
  terminate(): Promise<void>;
}

const RESOURCE_LIMITS: Record<string, ResourceLimits> = {
  nano: {
    maxOldGenerationSizeMb: 128,
    maxYoungGenerationSizeMb: 16,
    codeRangeSizeMb: 64,
  },
  micro: {
    maxOldGenerationSizeMb: 256,
    maxYoungGenerationSizeMb: 32,
    codeRangeSizeMb: 64,
  },
  small: {
    maxOldGenerationSizeMb: 512,
    maxYoungGenerationSizeMb: 64,
    codeRangeSizeMb: 64,
  },
  medium: {
    maxOldGenerationSizeMb: 1024,
    maxYoungGenerationSizeMb: 128,
    codeRangeSizeMb: 64,
  },
};

export function spawnWorkerThread(
  handshake: WorkerHandshakeData,
  resourceClass: keyof typeof RESOURCE_LIMITS,
): WorkerHandle {
  const worker = new Worker(WORKER_ENTRY_PATH, {
    workerData: handshake,
    resourceLimits: RESOURCE_LIMITS[resourceClass],
  });

  const messageHandlers: Array<(m: WorkerToHostMessage) => void> = [];
  const exitHandlers: Array<(code: number, reason?: Error) => void> = [];

  worker.on('message', (m: WorkerToHostMessage) => {
    for (const h of messageHandlers) h(m);
  });
  worker.on('exit', (code: number) => {
    for (const h of exitHandlers) h(code);
  });
  worker.on('error', (err: Error) => {
    for (const h of exitHandlers) h(1, err);
  });

  return {
    postMessage: (msg) => worker.postMessage(msg),
    onMessage: (handler) => {
      messageHandlers.push(handler);
    },
    onExit: (handler) => {
      exitHandlers.push(handler);
    },
    terminate: async () => {
      await worker.terminate();
    },
  };
}

export interface InProcessHandleOptions {
  importBundle: (specifier: string) => Promise<{ default?: Plugin; plugin?: Plugin }>;
  /** Inject a synthetic exit (e.g. from supervisor kill). */
  onTerminate?: () => void;
}

/**
 * In-process implementation used for tests. Wires {@link createPluginWorker}
 * directly to two callback chains, no thread spawn.
 */
export function inProcessHandle(
  handshake: WorkerHandshakeData,
  opts: InProcessHandleOptions,
): WorkerHandle {
  const outbound: Array<(m: WorkerToHostMessage) => void> = [];
  const exitHandlers: Array<(code: number, reason?: Error) => void> = [];
  let inboundHandler: ((m: HostToWorkerMessage) => void) | null = null;
  let terminated = false;

  const handle: WorkerHandle = {
    postMessage: (msg) => {
      if (terminated) return;
      inboundHandler?.(msg);
    },
    onMessage: (h) => {
      outbound.push(h);
    },
    onExit: (h) => {
      exitHandlers.push(h);
    },
    terminate: async () => {
      if (terminated) return;
      terminated = true;
      opts.onTerminate?.();
      for (const h of exitHandlers) h(0);
    },
  };

  void createPluginWorker(
    handshake,
    {
      postMessage: (m) => {
        if (terminated) return;
        for (const h of outbound) h(m);
      },
      onMessage: (h) => {
        inboundHandler = h;
      },
    },
    opts.importBundle,
  ).catch((err) => {
    terminated = true;
    for (const h of exitHandlers) h(1, err instanceof Error ? err : new Error(String(err)));
  });

  return handle;
}
