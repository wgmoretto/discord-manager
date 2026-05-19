import { describe, expect, it } from 'vitest';
import { contractSatisfies } from './contract-semver.js';

describe('contractSatisfies', () => {
  it('accepts an exact match', () => {
    expect(contractSatisfies('1.0.0', '1.0.0').ok).toBe(true);
  });

  it('rejects exact mismatch', () => {
    expect(contractSatisfies('1.0.0', '1.0.1').ok).toBe(false);
  });

  it('accepts caret-compatible runtime', () => {
    expect(contractSatisfies('^1.0.0', '1.4.2').ok).toBe(true);
  });

  it('rejects runtime below caret minimum', () => {
    expect(contractSatisfies('^1.5.0', '1.4.0').ok).toBe(false);
  });

  it('rejects a major mismatch even with caret', () => {
    const r = contractSatisfies('^2.0.0', '1.0.0');
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/major mismatch/);
  });

  it('rejects an unparseable range', () => {
    expect(contractSatisfies('weird', '1.0.0').ok).toBe(false);
  });
});
