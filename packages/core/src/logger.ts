import pino, { type Logger, type LoggerOptions } from 'pino';

export type AppLogger = Logger;

const isProd = process.env.NODE_ENV === 'production';

const baseOptions: LoggerOptions = {
  level: process.env.LOG_LEVEL ?? (isProd ? 'info' : 'debug'),
  redact: {
    paths: ['req.headers.authorization', '*.token', '*.password', '*.secret'],
    censor: '[redacted]',
  },
  base: {
    service: process.env.SERVICE_NAME ?? 'discord-manager',
  },
};

const prettyTransport: LoggerOptions['transport'] = !isProd
  ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } }
  : undefined;

export function createLogger(bindings: Record<string, unknown> = {}): AppLogger {
  const options: LoggerOptions = prettyTransport
    ? { ...baseOptions, transport: prettyTransport }
    : baseOptions;
  return pino(options).child(bindings);
}
