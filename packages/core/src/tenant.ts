import { z } from 'zod';

export const TenantIdSchema = z
  .string()
  .uuid({ message: 'tenantId must be a UUID' });

export type TenantId = z.infer<typeof TenantIdSchema>;

export interface TenantScope {
  tenantId: TenantId;
}

export function assertTenantScope<T extends Partial<TenantScope>>(
  value: T,
): asserts value is T & TenantScope {
  TenantIdSchema.parse(value.tenantId);
}

export function tenantCacheKey(tenantId: TenantId, ...parts: ReadonlyArray<string>): string {
  return ['t', tenantId, ...parts].join(':');
}
