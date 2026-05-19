# @discord-manager/db

Database schema + typed client wrapper.

> Scaffold only. The Prisma schema (multi-tenancy model, RLS strategy) is being
> designed in [WGM-18](https://github.com/wgmoretto/discord-manager). For now this
> package exports a `DatabaseConfigSchema` + a placeholder `createDbClient` so
> downstream code can wire its dependency type-correctly.
