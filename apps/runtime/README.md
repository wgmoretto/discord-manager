# @discord-manager/runtime

Node worker that hosts the Discord gateway client (discord.js) and the plugin loader.

> Scaffold only. The gateway wiring, sharding, and plugin loader land in WGM-17.
> Today `main.ts` just validates env, logs a boot line, and stays idle.

## Dev

```bash
pnpm --filter @discord-manager/runtime dev
```
