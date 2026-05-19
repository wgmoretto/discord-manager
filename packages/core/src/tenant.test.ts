import { describe, expect, it } from 'vitest';
import { TenantIdSchema, assertTenantScope, tenantCacheKey } from './tenant.js';

describe('tenant', () => {
  const valid = '550e8400-e29b-41d4-a716-446655440000';

  it('accepts UUID tenant ids', () => {
    expect(TenantIdSchema.parse(valid)).toBe(valid);
  });

  it('rejects non-UUID strings', () => {
    expect(() => TenantIdSchema.parse('not-a-uuid')).toThrow();
  });

  it('asserts tenant scope', () => {
    const ctx = { tenantId: valid };
    expect(() => assertTenantScope(ctx)).not.toThrow();
  });

  it('builds tenant-scoped cache keys', () => {
    expect(tenantCacheKey(valid, 'rate-limit', 'msg:42')).toBe(
      `t:${valid}:rate-limit:msg:42`,
    );
  });
});
