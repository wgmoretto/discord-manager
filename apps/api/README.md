# @discord-manager/api

Fastify HTTP API for the Discord Manager platform.

## Endpoints (today)

- `GET /healthz` — liveness.
- `GET /readyz` — readiness.

Real feature routes (tenants, bots, plugins, billing) land as we work through
WGM-17 / WGM-18 and the billing follow-ups.

## Dev

```bash
pnpm --filter @discord-manager/api dev
# defaults: http://0.0.0.0:4000
```

## Env

See repo-root [`.env.example`](../../.env.example). Local dev minimally needs
`HOST`, `PORT`, `CORS_ORIGINS`.
