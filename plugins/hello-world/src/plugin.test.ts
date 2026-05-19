import { describe, expect, it } from 'vitest';
import { configSchema } from './plugin.js';
import { manifest } from './manifest.js';

describe('hello-world plugin', () => {
  it('rejects config with missing welcome channel', () => {
    expect(configSchema.safeParse({}).success).toBe(false);
  });

  it('applies default template', () => {
    const parsed = configSchema.parse({ welcomeChannelId: '123456789012345678' });
    expect(parsed.template).toBe('Welcome, {user}!');
  });

  it('declares only the capabilities it uses', () => {
    expect(manifest.capabilities).toEqual(['messages.send', 'members.read']);
  });
});
