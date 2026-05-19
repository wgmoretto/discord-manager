import { describe, expect, it } from 'vitest';
import { PluginManifestSchema, SDK_VERSION } from './index.js';

describe('plugin-sdk', () => {
  it('parses a valid manifest', () => {
    const parsed = PluginManifestSchema.parse({
      id: 'ticket',
      name: 'Ticket Bot',
      version: '0.1.0',
    });
    expect(parsed.id).toBe('ticket');
  });

  it('rejects an invalid semver', () => {
    const result = PluginManifestSchema.safeParse({
      id: 'ticket',
      name: 'Ticket Bot',
      version: 'banana',
    });
    expect(result.success).toBe(false);
  });

  it('exposes SDK_VERSION', () => {
    expect(SDK_VERSION).toBe('0.0.0');
  });
});
