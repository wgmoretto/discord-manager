# discord-manager

> Multi-tenant SaaS platform for managing Discord bots — plugin-based, self-serve, team-ready.

## What is this?

`discord-manager` lets teams create, configure, and deploy Discord bots through a web dashboard — no coding required. Each tenant gets an isolated workspace with their own bots, channels, and plugin library. Think of it as Zapier for Discord bots, but with a persistent bot runtime and a plugin marketplace.

## Stack

Per [ADR-0001](https://github.com/wgmoretto/discord-manager) (Node 22, pnpm workspaces + Turborepo):

| Layer | Choice |
|---|---|
| Language | TypeScript 5 (strict) on Node 22 LTS |
| HTTP | Fastify 5 |
| ORM / DB | Prisma → PostgreSQL 16 |
| Cache / queue | Redis 7 + BullMQ |
| Bot gateway | discord.js 14 |
| Front | Next.js 15 (App Router) + React 19 |
| Style | Tailwind + shadcn/ui (lands with first dashboard PR) |
| Tests | Vitest |
| Lint | ESLint 9 flat + Prettier 3 |

## Repository layout

```
discord-manager/
├── apps/
│   ├── api/         # Fastify HTTP API (dashboard backend + plugin admin)
│   ├── runtime/     # Node worker hosting discord.js + plugin loader
│   └── web/         # Next.js 15 — landing + dashboard
└── packages/
    ├── config/      # Shared eslint/tsconfig/prettier
    ├── core/        # Logger, tenancy helpers, shared primitives
    ├── db/          # Prisma schema + typed client (real schema lands in WGM-18)
    ├── plugin-sdk/  # Plugin contract (lifecycle, config, events) — WGM-17
    └── ui/          # Design tokens + (future) shadcn components
```

## Prerequisites

- **Node** 22 LTS (`.nvmrc` provided — `nvm use`)
- **pnpm** 9.x (enable via `corepack enable && corepack prepare pnpm@9.15.0 --activate`)
- **Docker** + Docker Compose (for local Postgres + Redis)

## Quick start

```bash
git clone git@github.com:wgmoretto/discord-manager.git
cd discord-manager

cp .env.example .env       # never commit .env
pnpm install
docker compose up -d       # postgres + redis on default ports

# Run everything in parallel (HMR everywhere):
pnpm dev

# Or scope to one app:
pnpm --filter @discord-manager/api dev
pnpm --filter @discord-manager/web dev
pnpm --filter @discord-manager/runtime dev
```

## Common scripts

All scripts are routed through Turborepo so they pick up the dependency graph and cache:

| Script | What it does |
|---|---|
| `pnpm lint` | Lint every workspace |
| `pnpm typecheck` | `tsc --noEmit` everywhere |
| `pnpm test` | Vitest in every workspace |
| `pnpm build` | Build all apps & packages |
| `pnpm format` / `pnpm format:check` | Prettier — write / check |
| `pnpm dev` | Parallel dev servers |

## Adding a new app or package (under 5 minutes)

1. **Pick a slot**: app → `apps/<name>` ; library → `packages/<name>`. Workspaces in `pnpm-workspace.yaml` already cover both.
2. **Copy a sibling** to inherit conventions:
   - Library: `cp -r packages/core packages/<name>` then rename `package.json` (`name`, `description`).
   - App (Node): `cp -r apps/api apps/<name>` and trim feature code.
   - App (Next): `cp -r apps/web apps/<name>` and trim routes.
3. **Wire the tsconfig**: extend `@discord-manager/config/tsconfig/{library,node,nextjs}.json` from your new `tsconfig.json`.
4. **Wire ESLint**: `eslint src` using the root flat config (`packages/config/eslint.config.js`). Next apps use their `.eslintrc.json` extending `next/core-web-vitals`.
5. **Add a test**: drop one `src/**/*.test.ts` so `pnpm test` proves the package is wired.
6. **Add to root `tsconfig.json` references** so `tsc -b` builds the new package.
7. **Run** `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

Inter-package imports use the workspace name and the package's `exports` map — never reach across `src/` directly:

```ts
import { createLogger } from '@discord-manager/core';
import { PluginManifestSchema } from '@discord-manager/plugin-sdk';
```

## CI

GitHub Actions runs `lint → typecheck → test → build` on every PR and on `main` — see `.github/workflows/ci.yml`.

## Architecture

Decisions live as ADRs on the originating issues. Today:

- **ADR-0001** — Stack ([WGM-16](https://github.com/wgmoretto/discord-manager)).
- Pending: ADR-0002 (auth), ADR-0003 (hosting), ADR-0004 (billing), ADR-0005 (sharding), ADR-0006 (retention/compliance).

## Vision

Full vision and product decisions: [`docs/VISION.md`](docs/VISION.md)

## License

MIT — see [`LICENSE`](LICENSE)
