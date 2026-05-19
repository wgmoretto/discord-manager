import { describe, expect, it } from 'vitest';
import { buildEnv } from './env.js';

describe('runtime env', () => {
  it('applies defaults', () => {
    const env = buildEnv({} as NodeJS.ProcessEnv);
    expect(env.NODE_ENV).toBe('development');
    expect(env.SHARD_COUNT).toBe(1);
    expect(env.SHARD_ID).toBe(0);
  });

  it('coerces SHARD_ID', () => {
    const env = buildEnv({ SHARD_ID: '3', SHARD_COUNT: '4' } as NodeJS.ProcessEnv);
    expect(env.SHARD_ID).toBe(3);
    expect(env.SHARD_COUNT).toBe(4);
  });
});
