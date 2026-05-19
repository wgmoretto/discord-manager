import { createLogger } from '@discord-manager/core';
import { CapabilityBroker } from './capability-broker.js';
import { InMemoryChannelPolicy } from './channel-policy.js';
import { AllowlistContentFilter } from './content-filter.js';
import { FakeDiscordRest } from './discord-rest.js';
import { buildEnv } from './env.js';
import { InMemoryHostStore } from './host-store.js';
import { PluginHost } from './plugin-host.js';
import { PluginRouter } from './plugin-router.js';
import { RateLimiter } from './rate-limiter.js';
import { InMemoryTenantResolver } from './tenant-resolver.js';

async function main(): Promise<void> {
  const env = buildEnv(process.env);
  const logger = createLogger({ service: 'runtime', shardId: env.SHARD_ID });

  const store = new InMemoryHostStore();
  const channelPolicy = new InMemoryChannelPolicy();
  const tenants = new InMemoryTenantResolver();
  const broker = new CapabilityBroker({
    // Until a real Discord client lands, the broker records calls instead
    // of hitting the network. Wiring `discord.js` REST is the immediate
    // follow-up (tracked in the discord-client adapter task).
    discord: new FakeDiscordRest(),
    rateLimiter: new RateLimiter(),
    contentFilter: new AllowlistContentFilter(),
    channelPolicy,
    hostStore: store,
  });

  const host = new PluginHost({ broker, store, logger });
  const router = new PluginRouter(host, tenants, channelPolicy);

  logger.info(
    {
      shardCount: env.SHARD_COUNT,
      shardId: env.SHARD_ID,
      plugins: host.pluginIds().length,
    },
    'runtime boot — plugin host wired (discord.js gateway client lands next)',
  );

  if (!env.DISCORD_BOT_TOKEN) {
    logger.warn('DISCORD_BOT_TOKEN not set — staying idle (no gateway connection)');
  }

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    logger.info({ signal }, 'shutting down runtime');
    await host.shutdown();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  // Reference unused yet to avoid eslint "unused" once the real gateway lands.
  void router;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  void main();
}

export { main };
