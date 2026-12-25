import { describe, it, expect } from 'vitest';
import { sanitizePrefs, directed, pairScore, unchosen, MUTUAL_BONUS } from '../../src/core/preferences';

describe('preferences', () => {
  it('pairScore mutual first choice = 25', () => {
    const p = { A: ['B'], B: ['A'] };
    expect(MUTUAL_BONUS).toBe(5);
    expect(pairScore(p, 'A', 'B')).toBe(25);
  });
  it('pairScore one-way second choice = 5', () => {
    const p = { A: ['C', 'B'], B: [] as string[] };
    expect(pairScore(p, 'A', 'B')).toBe(5);
    expect(directed(p, 'A', 'C')).toBe(10);
    expect(directed(p, 'B', 'A')).toBe(0);
  });
  it('sanitizePrefs removes self, duplicates, absent; missing -> []', () => {
    const out = sanitizePrefs({ A: ['A', 'B', 'X', 'B', 'C'], C: ['A'] }, ['A', 'B', 'C']);
    expect(out).toEqual({ A: ['B', 'C'], B: [], C: ['A'] });
  });
  it('unchosen finds students nobody picked', () => {
    const p = { A: ['B'], B: ['A'], C: ['A'], D: [] as string[] };
    expect(unchosen(p, ['A', 'B', 'C', 'D']).sort()).toEqual(['C', 'D']);
  });
});
