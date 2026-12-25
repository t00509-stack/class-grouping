import { describe, it, expect } from 'vitest';
import { mulberry32, shuffle, pick } from '../../src/core/rng';

describe('rng', () => {
  it('mulberry32 is deterministic and in [0,1)', () => {
    const a = mulberry32(42), b = mulberry32(42);
    const xs = Array.from({ length: 5 }, a), ys = Array.from({ length: 5 }, b);
    expect(xs).toEqual(ys);
    for (const x of xs) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); }
  });
  it('shuffle returns a permutation without mutating', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const copy = [...src];
    const out = shuffle(src, mulberry32(1));
    expect(src).toEqual(copy);
    expect([...out].sort((x, y) => x - y)).toEqual(copy);
  });
  it('pick returns an element', () => {
    expect([1, 2, 3]).toContain(pick([1, 2, 3], mulberry32(5)));
  });
});
