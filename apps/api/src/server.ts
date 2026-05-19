import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import { buildEnv } from './env.js';
import { registerHealthRoutes } from './routes/health.js';

export async function buildServer() {
  const env = buildEnv(process.env);

  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? (env.NODE_ENV === 'production' ? 'info' : 'debug'),
      redact: ['req.headers.authorization', '*.token', '*.password', '*.secret'],
      base: { service: 'api' },
    },
    disableRequestLogging: false,
    trustProxy: true,
  });

  await app.register(sensible);
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, { origin: env.CORS_ORIGINS, credentials: true });

  await registerHealthRoutes(app);

  return { app, env };
}

async function main() {
  const { app, env } = await buildServer();
  try {
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  void main();
}
