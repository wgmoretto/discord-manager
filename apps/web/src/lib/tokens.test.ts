import { describe, expect, it } from 'vitest';
import { tokens } from '@discord-manager/ui';

describe('web app', () => {
  it('imports shared design tokens', () => {
    expect(tokens.color.brand[500]).toBeDefined();
  });
});
