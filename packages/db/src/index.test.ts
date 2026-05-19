import { describe, expect, it } from 'vitest';
import { createDbClient, loadDatabaseConfig } from './index.js';

describe('db', () => {
  it('loads config from env', () => {
    const cfg = loadDatabaseConfig({
      DATABASE_URL: 'postgres://user:pass@localhost:5432/discord_manager',
      DATABASE_SSL: 'true',
    } as NodeJS.ProcessEnv);
    expect(cfg.ssl).toBe(true);
  });

  it('rejects an invalid URL', () => {
    expect(() => loadDatabaseConfig({ DATABASE_URL: 'not-a-url' } as NodeJS.ProcessEnv)).toThrow();
  });

  it('placeholder client pings ok', async () => {
    const client = createDbClient({ url: 'postgres://x/y', ssl: false });
    await expect(client.ping()).resolves.toBe(true);
  });
});
