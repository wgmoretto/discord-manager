import { describe, expect, it } from 'vitest';
import { tokens } from './tokens.js';

describe('design tokens', () => {
  it('exposes brand palette', () => {
    expect(tokens.color.brand[500]).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('exposes discord palette', () => {
    expect(tokens.color.discord.blurple).toBe('#5865f2');
  });
});
