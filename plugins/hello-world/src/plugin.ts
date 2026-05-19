import { z } from 'zod';
import type {
  ChannelId,
  Plugin,
} from '@discord-manager/plugin-sdk';
import { toChannelId } from '@discord-manager/plugin-sdk';

export const configSchema = z
  .object({
    welcomeChannelId: z.string().regex(/^\d{17,20}$/),
    template: z.string().max(500).default('Welcome, {user}!'),
  })
  .strict();

export type HelloWorldConfig = z.infer<typeof configSchema>;

const plugin: Plugin<HelloWorldConfig> = {
  configSchema,

  async install(ctx) {
    ctx.logger.info('hello-world installed', { tenantId: ctx.tenantId });
  },

  async configure(ctx, _old, next) {
    ctx.logger.info('config applied', { welcomeChannelId: next.welcomeChannelId });
  },

  async start(ctx) {
    ctx.metrics.counter('starts');
    ctx.logger.info('hello-world started');
  },

  async onEvent(ctx, event) {
    if (event.kind !== 'member.join') return;
    const text = ctx.config.template.replace('{user}', `<@${event.member.userId}>`);
    const channelId: ChannelId = toChannelId(ctx.config.welcomeChannelId);
    try {
      await ctx.discord.messages.send(channelId, { content: text });
      ctx.metrics.counter('welcome_sent');
    } catch (err) {
      ctx.logger.warn('welcome failed', { err: String(err) });
      ctx.metrics.counter('welcome_failed');
    }
  },

  async stop(ctx, reason) {
    ctx.logger.info('hello-world stopping', { reason });
  },
};

export default plugin;
