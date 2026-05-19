import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rate-limiter.js';

describe('RateLimiter', () => {
  it('allows up to capacity then rate-limits', () => {
    const t = 0;
    const rl = new RateLimiter(() => t);
    const key = { tenantId: 'A', pluginId: 'p', route: 'messages.send' };
    for (let i = 0; i < 5; i++) {
      expect(rl.consume(key, 'nano').ok).toBe(true);
    }
    expect(rl.consume(key, 'nano').ok).toBe(false);
  });

  it('refills over time', () => {
    let t = 0;
    const rl = new RateLimiter(() => t);
    const key = { tenantId: 'A', pluginId: 'p', route: 'messages.send' };
    for (let i = 0; i < 5; i++) rl.consume(key, 'nano');
    expect(rl.consume(key, 'nano').ok).toBe(false);
    t += 2000; // 2s × 0.5tok/s = 1 token refilled
    expect(rl.consume(key, 'nano').ok).toBe(true);
  });

  it('keys are scoped by (tenant, plugin, route)', () => {
    const t = 0;
    const rl = new RateLimiter(() => t);
    for (let i = 0; i < 5; i++) {
      rl.consume({ tenantId: 'A', pluginId: 'p', route: 'r' }, 'nano');
    }
    expect(
      rl.consume({ tenantId: 'B', pluginId: 'p', route: 'r' }, 'nano').ok,
    ).toBe(true);
  });
});
