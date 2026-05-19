import { describe, expect, it } from 'vitest';
import {
  PLUGIN_CONTRACT_VERSION,
  PluginManifestSchema,
  definePluginManifest,
} from './index.js';

describe('plugin-sdk public surface', () => {
  it('exports the v1.0.0 contract constant', () => {
    expect(PLUGIN_CONTRACT_VERSION).toBe('1.0.0');
  });

  it('parses a complete manifest with capabilities and intents', () => {
    const m = PluginManifestSchema.parse({
      id: 'hello-world',
      name: 'Hello World',
      version: '1.0.0',
      contract: '^1.0.0',
      description: 'demo',
      author: 'WGM',
      intents: ['Guilds', 'GuildMembers'],
      capabilities: ['messages.send', 'members.read'],
      resourceClass: 'nano',
    });
    expect(m.intents).toEqual(['Guilds', 'GuildMembers']);
    expect(m.capabilities).toEqual(['messages.send', 'members.read']);
    expect(m.resourceClass).toBe('nano');
  });

  it('applies defaults (intents, capabilities, commands, resourceClass)', () => {
    const m = PluginManifestSchema.parse({
      id: 'minimal',
      name: 'Minimal',
      version: '0.1.0',
      contract: '^1.0.0',
      description: '',
      author: 'WGM',
    });
    expect(m.intents).toEqual([]);
    expect(m.capabilities).toEqual([]);
    expect(m.commands).toEqual([]);
    expect(m.resourceClass).toBe('micro');
  });

  it('rejects manifest with unknown capability', () => {
    const r = PluginManifestSchema.safeParse({
      id: 'bad',
      name: 'Bad',
      version: '0.1.0',
      contract: '^1.0.0',
      description: '',
      author: 'WGM',
      capabilities: ['email.send'],
    });
    expect(r.success).toBe(false);
  });

  it('rejects manifest with invalid id pattern', () => {
    const r = PluginManifestSchema.safeParse({
      id: 'Bad ID',
      name: 'Bad',
      version: '0.1.0',
      contract: '^1.0.0',
      description: '',
      author: 'WGM',
    });
    expect(r.success).toBe(false);
  });

  it('rejects manifest with bad semver in version', () => {
    const r = PluginManifestSchema.safeParse({
      id: 'bad',
      name: 'Bad',
      version: 'banana',
      contract: '^1.0.0',
      description: '',
      author: 'WGM',
    });
    expect(r.success).toBe(false);
  });

  it('definePluginManifest is an identity helper that preserves type', () => {
    const m = definePluginManifest({
      id: 'demo',
      name: 'Demo',
      version: '1.0.0',
      contract: '^1.0.0',
      description: '',
      author: 'WGM',
      intents: [],
      capabilities: [],
      commands: [],
      resourceClass: 'micro',
    });
    expect(m.id).toBe('demo');
  });
});
