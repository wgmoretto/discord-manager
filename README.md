# discord-manager

> Multi-tenant SaaS platform for managing Discord bots — plugin-based, self-serve, team-ready.

## What is this?

`discord-manager` lets teams create, configure, and deploy Discord bots through a web dashboard — no coding required. Each tenant gets an isolated workspace with their own bots, channels, and plugin library. Think of it as Zapier for Discord bots, but with a persistent bot runtime and a plugin marketplace.

## Key concepts

| Concept | Description |
|---|---|
| **Tenant** | A team or organisation with their own isolated workspace |
| **Bot** | A Discord bot instance tied to a tenant, runs 24/7 in the cloud |
| **Plugin** | A self-contained behaviour module (e.g. Welcome DM, Auto-role, Moderation) |
| **Workspace** | Web dashboard where tenants manage bots, channels, and plugins |

## High-level roadmap

1. **Foundation** — monorepo scaffold, auth, tenant model (current)
2. **Bot runtime** — persistent bot process per tenant, lifecycle management
3. **Plugin system** — plugin registry, install/uninstall, config UI
4. **Dashboard** — web UI for bot and plugin management
5. **Marketplace** — public plugin store, developer SDK
6. **Enterprise** — SSO, audit logs, custom domains

## Vision

Full vision and product decisions: [`docs/VISION.md`](docs/VISION.md)

## License

MIT — see [`LICENSE`](LICENSE)
