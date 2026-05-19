import { createLogger } from '@discord-manager/core';
import { buildEnv } from './env.js';

async function main(): Promise<void> {
  const env = buildEnv(process.env);
  const logger = createLogger({ service: 'runtime', shardId: env.SHARD_ID });

  logger.info(
    { shardCount: env.SHARD_COUNT, shardId: env.SHARD_ID },
    'runtime boot (scaffold — gateway client wires up in WGM-17)',
  );

  if (!env.DISCORD_BOT_TOKEN) {
    logger.warn('DISCORD_BOT_TOKEN not set — staying idle');
  }

  // Keep the process alive; real gateway client wires up with WGM-17.
  process.on('SIGINT', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  void main();
}

export { main };
