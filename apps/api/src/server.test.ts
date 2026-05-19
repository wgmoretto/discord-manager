import { describe, expect, it } from 'vitest';
import { buildServer } from './server.js';

describe('api server', () => {
  it('responds 200 on /healthz', async () => {
    const { app } = await buildServer();
    try {
      const res = await app.inject({ method: 'GET', url: '/healthz' });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ status: 'ok' });
    } finally {
      await app.close();
    }
  });
});
