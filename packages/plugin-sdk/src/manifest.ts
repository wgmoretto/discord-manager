import { z } from 'zod';

export const PluginIntentSchema = z.enum([
  'Guilds',
  'GuildMembers',
  'GuildModeration',
  'GuildMessages',
  'GuildMessageReactions',
  'GuildVoiceStates',
  'GuildPresences',
  'DirectMessages',
  'MessageContent',
]);

export type PluginIntent = z.infer<typeof PluginIntentSchema>;

export const PluginCapabilitySchema = z.enum([
  'messages.read',
  'messages.send',
  'messages.delete',
  'messages.edit',
  'reactions.add',
  'reactions.remove',
  'members.read',
  'members.kick',
  'members.ban',
  'members.roles.assign',
  'channels.read',
  'channels.manage',
  'voice.join',
  'voice.speak',
  'interactions.commands',
  'interactions.components',
  'storage.kv',
  'storage.sql',
  'scheduler.cron',
]);

export type PluginCapability = z.infer<typeof PluginCapabilitySchema>;

export const PluginResourceClassSchema = z.enum(['nano', 'micro', 'small', 'medium']);
export type PluginResourceClass = z.infer<typeof PluginResourceClassSchema>;

const SemverSchema = z
  .string()
  .regex(/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/, 'invalid semver');
const SemverRangeSchema = z
  .string()
  .regex(/^\^?\d+\.\d+\.\d+$/, 'invalid semver range');

export const PluginCommandSchema = z.object({
  name: z.string().regex(/^[\w-]{1,32}$/),
  description: z.string().min(1).max(100),
  options: z.array(z.unknown()).optional(),
});

export type PluginCommand = z.infer<typeof PluginCommandSchema>;

export const PluginManifestSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/),
    name: z.string().min(1).max(80),
    version: SemverSchema,
    contract: SemverRangeSchema,
    description: z.string().max(280),
    author: z.string().max(120),
    icon: z.string().url().optional(),
    intents: z.array(PluginIntentSchema).default([]),
    capabilities: z.array(PluginCapabilitySchema).default([]),
    commands: z.array(PluginCommandSchema).default([]),
    resourceClass: PluginResourceClassSchema.default('micro'),
  })
  .strict();

export type PluginManifest = z.infer<typeof PluginManifestSchema>;

/**
 * Type-safe helper. Validates at parse time in dev/test environments via the
 * caller; the runtime always re-validates at load.
 */
export function definePluginManifest<const M extends PluginManifest>(manifest: M): M {
  return manifest;
}
