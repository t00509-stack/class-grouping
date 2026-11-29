import { describe, it, expect } from 'vitest';
import { resolveContest, breakTie } from '../../src/core/jiaobei';
import { mulberry32 } from '../../src/core/rng';

describe('jiaobei', () => {
  it('winner is a contender with 聖筊, others are not', () => {
    for (let s = 0; s < 50; s++) {
      const c = ['0', '1', '2'];
      const r = resolveContest(c, mulberry32(s));
      expect(c).toContain(r.winner);
      expect(r.tosses[r.winner]).toBe('聖筊');
      for (const x of c) if (x !== r.winner) expect(['笑筊', '陰筊']).toContain(r.tosses[x]);
    }
  });
  it('winner varies with seed', () => {
    const w = new Set(Array.from({ length: 40 }, (_, s) => resolveContest(['a', 'b'], mulberry32(s)).winner));
    expect(w.size).toBe(2);
  });
  it('breakTie returns slots distinct candidates', () => {
    const r = breakTie(['A', 'B', 'C', 'D'], 2, mulberry32(1));
    expect(r.length).toBe(2);
    expect(new Set(r).size).toBe(2);
    for (const x of r) expect(['A', 'B', 'C', 'D']).toContain(x);
  });
  it('throws on empty contenders', () => {
    expect(() => resolveContest([], mulberry32(1))).toThrow();
  });
});
