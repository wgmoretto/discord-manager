import type { PluginResourceClass } from '@discord-manager/plugin-sdk';

/**
 * Token-bucket rate-limit keyed by (tenantId, pluginId, route).
 * MVP defaults — Discord's `X-RateLimit-*` headers will refine this in WGM-XX.
 */
export interface RateLimitDecision {
  readonly ok: boolean;
  readonly retryAfterMs: number;
}

export interface RateLimitKey {
  readonly tenantId: string;
  readonly pluginId: string;
  readonly route: string;
}

export interface RateLimitPolicy {
  readonly capacity: number;
  readonly refillPerSecond: number;
}

const RESOURCE_CLASS_DEFAULT: Record<PluginResourceClass, RateLimitPolicy> = {
  nano: { capacity: 5, refillPerSecond: 0.5 },
  micro: { capacity: 20, refillPerSecond: 2 },
  small: { capacity: 60, refillPerSecond: 6 },
  medium: { capacity: 200, refillPerSecond: 20 },
};

interface Bucket {
  tokens: number;
  lastRefillMs: number;
  policy: RateLimitPolicy;
}

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly defaults: typeof RESOURCE_CLASS_DEFAULT = RESOURCE_CLASS_DEFAULT,
  ) {}

  private keyOf(k: RateLimitKey): string {
    return `${k.tenantId}|${k.pluginId}|${k.route}`;
  }

  private bucketFor(k: RateLimitKey, resourceClass: PluginResourceClass): Bucket {
    const id = this.keyOf(k);
    let b = this.buckets.get(id);
    if (!b) {
      const policy = this.defaults[resourceClass];
      b = { tokens: policy.capacity, lastRefillMs: this.now(), policy };
      this.buckets.set(id, b);
    }
    return b;
  }

  private refill(b: Bucket): void {
    const now = this.now();
    const elapsed = (now - b.lastRefillMs) / 1000;
    if (elapsed <= 0) return;
    b.tokens = Math.min(b.policy.capacity, b.tokens + elapsed * b.policy.refillPerSecond);
    b.lastRefillMs = now;
  }

  consume(
    key: RateLimitKey,
    resourceClass: PluginResourceClass,
  ): RateLimitDecision {
    const bucket = this.bucketFor(key, resourceClass);
    this.refill(bucket);
    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return { ok: true, retryAfterMs: 0 };
    }
    const missing = 1 - bucket.tokens;
    const retryAfterMs = Math.ceil((missing / bucket.policy.refillPerSecond) * 1000);
    return { ok: false, retryAfterMs };
  }
}
