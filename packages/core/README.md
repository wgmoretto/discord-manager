# @discord-manager/core

Shared primitives used by `apps/api` and `apps/runtime`:

- `createLogger` — pino-based structured logger with tenant-safe redaction.
- `TenantIdSchema`, `assertTenantScope`, `tenantCacheKey` — tenancy helpers.

Future modules (rate-limit, content-filter, audit) land here as they're built.
