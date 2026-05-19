# Product Vision — discord-manager

## 1. What we're building

`discord-manager` is a **multi-tenant SaaS platform** that lets any team manage Discord bots through a web dashboard — without writing code or self-hosting a bot runtime.

### The problem

Running Discord bots today is painful for non-technical teams:
- Hosting a bot requires a server, environment setup, and 24/7 uptime management
- Each bot behaviour has to be custom-coded or patched from open-source forks
- There is no standard way to configure, audit, or share bot behaviours across teams

### Our answer

A hosted platform where teams can:
1. Connect their Discord server with one OAuth click
2. Install plugins (Welcome DM, Auto-role, Moderation, Tickets, etc.) from a marketplace
3. Configure each plugin through a UI — no code, no SSH
4. Get a persistent, managed bot runtime with logs and health monitoring

### Core principles

- **Plugin-first:** every bot behaviour is a plugin. The platform is an empty runtime until plugins are installed.
- **Multi-tenant isolation:** each tenant owns their bots, plugins, config, and data. No cross-tenant bleed.
- **Self-serve:** a new team should be fully operational in under 5 minutes.
- **Developer-extensible:** first-party plugins are built with the same SDK available to third-party developers.

## 2. Target users

| Persona | Need |
|---|---|
| Community managers | Automate moderation and onboarding without relying on a dev |
| Small dev teams | Ship a community bot fast without maintaining infra |
| Plugin developers | Publish behaviours to a marketplace and earn revenue |
| Enterprises | SSO, audit logs, compliance, white-label bots |

## 3. Architecture philosophy

The platform is a **monorepo** composed of:

- `apps/api` — REST + WebSocket backend (bot runtime orchestration, tenant management)
- `apps/web` — Next.js dashboard
- `packages/plugin-sdk` — SDK for building and testing plugins
- `packages/bot-runtime` — shared runtime that executes plugins inside a Discord.js bot process

Plugin isolation: each plugin is a sandboxed module. Plugins declare their intents (read messages, send messages, manage roles) and are granted only those permissions.

## 4. Milestones

| Milestone | Scope |
|---|---|
| **M0 — Foundation** | Monorepo scaffold, auth, tenant model, DB schema |
| **M1 — Bot runtime** | Persistent bot process per tenant, lifecycle management, basic logging |
| **M2 — Plugin system** | Plugin registry, install/uninstall, config storage, first-party plugins |
| **M3 — Dashboard** | Web UI: bot management, plugin marketplace, config editor |
| **M4 — Developer SDK** | Public plugin SDK, docs, CLI scaffold tool |
| **M5 — Enterprise** | SSO (SAML/OIDC), audit logs, custom domains, SLA |

## 5. Non-goals (for now)

- Voice channel features (out of scope until M4+)
- Mobile app
- Non-Discord platforms
