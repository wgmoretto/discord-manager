import { definePluginManifest } from '@discord-manager/plugin-sdk';

export const manifest = definePluginManifest({
  id: 'hello-world',
  name: 'Hello World',
  version: '1.0.0',
  contract: '^1.0.0',
  description: 'Greets new members in the configured welcome channel.',
  author: 'WGM',
  intents: ['Guilds', 'GuildMembers'],
  capabilities: ['messages.send', 'members.read'],
  commands: [],
  resourceClass: 'nano',
});
