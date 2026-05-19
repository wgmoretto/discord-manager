import { fileURLToPath } from 'node:url';

/**
 * URL of the compiled worker entry. The runtime passes this URL to
 * `new Worker(...)`. Source maps and dist layout mean this resolves to
 * `dist/internal/worker-entry.js` at runtime.
 */
export const WORKER_ENTRY_URL = new URL('./internal/worker-entry.js', import.meta.url);

export const WORKER_ENTRY_PATH = fileURLToPath(WORKER_ENTRY_URL);

export type { WorkerHandshakeData } from './internal/ipc.js';
